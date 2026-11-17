// 저장소 계층: 화면은 이 인터페이스만 쓴다.
// - LocalStore: Firebase 설정 전 시험용. 이 기기 브라우저(localStorage)에만 저장.
// - CloudStore: Firestore (오프라인 캐시 + 실시간 동기화, 부부 공유).
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type QueryConstraint,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { getBlob, ref, uploadBytes, type FirebaseStorage } from 'firebase/storage';
import type { Base, Col, Family, FamilySettings, Me } from '../types';

export type ErrorHandler = (msg: string) => void;
export interface Range {
  field: string;
  from?: number;
  to?: number;
}
const inRange = (o: Base, r?: Range) => {
  if (!r) return true;
  const v = (o as unknown as Record<string, number>)[r.field];
  return (r.from === undefined || v >= r.from) && (r.to === undefined || v < r.to);
};

export interface Store {
  mode: 'local' | 'cloud';
  me: Me;
  familyId: string;
  /** range 를 주면 그 필드 값이 from 이상, to 미만인 문서만 (기록이 쌓여도 읽기량을 줄이기 위해) */
  subscribe<T extends Base>(col: Col, cb: (items: T[]) => void, range?: Range): () => void;
  /** 새 문서. id 를 바로 돌려준다 (오프라인이어도 화면에 즉시 반영). */
  add(col: Col, data: object): string;
  set(col: Col, id: string, data: object): void;
  update(col: Col, id: string, patch: object): void;
  remove(col: Col, id: string): void;
  subscribeFamily(cb: (f: Family) => void): () => void;
  updateSettings(patch: Partial<FamilySettings>): void;
  /** 사진·영상 (클라우드 + Storage 설정 시에만) */
  canUpload: boolean;
  uploadMedia(file: File): Promise<string>;
  loadMedia(path: string): Promise<string>;
}

export const newId = () =>
  (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/-/g, '').slice(0, 20);

const strip = (o: object) =>
  Object.fromEntries(Object.entries(o).filter(([k, v]) => v !== undefined && k !== 'id' && k !== 'pending'));

/* ───────────── 로컬 (이 기기만) ───────────── */
const LKEY = 'tgn.local.v1';
interface LocalDb {
  family: Family;
  cols: Record<Col, Record<string, Base>>;
}

export class LocalStore implements Store {
  mode = 'local' as const;
  canUpload = false;
  me: Me = { uid: 'local', name: '나' };
  familyId = 'local';
  private db: LocalDb;
  private subs = new Map<string, Set<(v: unknown) => void>>();

  constructor() {
    let db: LocalDb | null = null;
    try {
      db = JSON.parse(localStorage.getItem(LKEY) || 'null');
    } catch {
      db = null;
    }
    this.db = db ?? {
      family: { id: 'local', memberUids: ['local'], members: { local: { name: '나', role: 'dad' } }, settings: { compareOn: true } },
      cols: { children: {}, records: {}, growth: {}, milestones: {}, checkups: {} },
    };
    window.addEventListener('storage', (e) => {
      if (e.key === LKEY && e.newValue) {
        try {
          this.db = JSON.parse(e.newValue);
          this.emitAll();
        } catch {
          /* 다른 탭이 쓴 값이 깨져 있으면 무시 */
        }
      }
    });
  }
  private save() {
    localStorage.setItem(LKEY, JSON.stringify(this.db));
  }
  private emit(key: string) {
    const v = key === 'family' ? this.db.family : Object.values(this.db.cols[key as Col]);
    this.subs.get(key)?.forEach((cb) => cb(v));
  }
  private emitAll() {
    this.subs.forEach((_, k) => this.emit(k));
  }
  private on(key: string, cb: (v: unknown) => void) {
    if (!this.subs.has(key)) this.subs.set(key, new Set());
    this.subs.get(key)!.add(cb);
    queueMicrotask(() => this.emit(key));
    return () => this.subs.get(key)!.delete(cb);
  }
  subscribe<T extends Base>(col: Col, cb: (items: T[]) => void, range?: Range) {
    return this.on(col, (v) => cb((v as T[]).filter((o) => inRange(o, range))));
  }
  add(col: Col, data: object) {
    const id = newId();
    this.set(col, id, data);
    return id;
  }
  set(col: Col, id: string, data: object) {
    const now = Date.now();
    this.db.cols[col][id] = { ...strip(data), id, by: 'local', byName: this.me.name, createdAt: now, updatedAt: now } as Base;
    this.save();
    this.emit(col);
  }
  update(col: Col, id: string, patch: object) {
    const cur = this.db.cols[col][id];
    if (!cur) return;
    this.db.cols[col][id] = { ...cur, ...strip(patch), updatedAt: Date.now() };
    this.save();
    this.emit(col);
  }
  remove(col: Col, id: string) {
    delete this.db.cols[col][id];
    this.save();
    this.emit(col);
  }
  subscribeFamily(cb: (f: Family) => void) {
    return this.on('family', cb as (v: unknown) => void);
  }
  updateSettings(patch: Partial<FamilySettings>) {
    this.db.family.settings = { compareOn: true, ...this.db.family.settings, ...patch };
    this.save();
    this.emit('family');
  }
  async uploadMedia(): Promise<string> {
    throw new Error('사진·영상은 클라우드 연결 후 쓸 수 있어요.');
  }
  async loadMedia(): Promise<string> {
    throw new Error('클라우드 연결이 필요해요.');
  }
}

/* ───────────── 클라우드 (Firestore) ───────────── */
export class CloudStore implements Store {
  mode = 'cloud' as const;
  canUpload: boolean;
  constructor(
    private fs: Firestore,
    private st: FirebaseStorage | undefined,
    public me: Me,
    public familyId: string,
    private onError: ErrorHandler,
  ) {
    this.canUpload = Boolean(st);
  }
  private colRef(col: Col) {
    return collection(this.fs, 'families', this.familyId, col);
  }
  private fail = (e: unknown) => this.onError(e instanceof Error ? e.message : String(e));

  subscribe<T extends Base>(col: Col, cb: (items: T[]) => void, range?: Range) {
    const cons: QueryConstraint[] = [];
    if (range?.from !== undefined) cons.push(where(range.field, '>=', range.from));
    if (range?.to !== undefined) cons.push(where(range.field, '<', range.to));
    return onSnapshot(
      query(this.colRef(col), ...cons),
      { includeMetadataChanges: true },
      (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as object), id: d.id, pending: d.metadata.hasPendingWrites }) as T)),
      this.fail,
    );
  }
  add(col: Col, data: object) {
    const id = newId();
    this.set(col, id, data);
    return id;
  }
  set(col: Col, id: string, data: object) {
    const now = Date.now();
    // await 하지 않는다: 오프라인이면 서버 응답이 올 때까지 기다리게 되므로. 캐시엔 즉시 반영된다.
    setDoc(doc(this.colRef(col), id), { ...strip(data), by: this.me.uid, byName: this.me.name, createdAt: now, updatedAt: now }).catch(
      this.fail,
    );
  }
  update(col: Col, id: string, patch: object) {
    updateDoc(doc(this.colRef(col), id), { ...strip(patch), updatedAt: Date.now() }).catch(this.fail);
  }
  remove(col: Col, id: string) {
    deleteDoc(doc(this.colRef(col), id)).catch(this.fail);
  }
  subscribeFamily(cb: (f: Family) => void) {
    return onSnapshot(
      doc(this.fs, 'families', this.familyId),
      (d) => d.exists() && cb({ ...(d.data() as Family), id: d.id }),
      this.fail,
    );
  }
  updateSettings(patch: Partial<FamilySettings>) {
    const p: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) p[`settings.${k}`] = v;
    updateDoc(doc(this.fs, 'families', this.familyId), p).catch(this.fail);
  }
  async uploadMedia(file: File) {
    if (!this.st) throw new Error('Storage 가 설정되지 않았어요.');
    if (file.size > 50 * 1024 * 1024) throw new Error('50MB 이하 파일만 올릴 수 있어요.');
    const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `families/${this.familyId}/media/${newId()}.${ext}`;
    await uploadBytes(ref(this.st, path), file, { contentType: file.type });
    return path;
  }
  async loadMedia(path: string) {
    if (!this.st) throw new Error('Storage 가 설정되지 않았어요.');
    // 공개 다운로드 링크(토큰 URL)를 만들지 않고, 보안 규칙을 거쳐 파일을 직접 받는다.
    const blob = await getBlob(ref(this.st, path));
    return URL.createObjectURL(blob);
  }
}
