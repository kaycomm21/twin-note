// ⑨ 설정 (M6 부부 공유 포함): 가족 계정·초대, 아이 정보, 비교 보기, 테마, 데이터 내보내기·가져오기
import { useRef, useState } from 'react';
import { useData } from '../store/DataContext';
import { inviteLink, signOut } from '../store/session';
import type { Store } from '../store/store';
import { toCsv, TYPE_LABEL, validRecord } from '../lib/records';
import { toYMD } from '../lib/age';
import { computeGrowth } from './Growth';
import { LMS_SOURCE } from '../lib/growth';
import { ChildChip, Icon, Seg, Sheet, Switch, Top } from '../components/ui';
import type { Base, Child, Col, RecordType } from '../types';
import type { Prefs } from '../App';

const COLS: Col[] = ['children', 'records', 'growth', 'milestones', 'checkups'];

const str = (v: unknown) => typeof v === 'string' && v.length > 0;
const ymd = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
/** 백업 파일의 각 항목이 앱이 읽을 수 있는 모양인지 (깨진 항목은 가져오지 않는다) */
const VALID: Record<Col, (o: Record<string, unknown>) => boolean> = {
  children: (o) => str(o.name) && ymd(o.birth) && (o.sex === 'M' || o.sex === 'F') && (o.color === 'blue' || o.color === 'orange'),
  records: (o) => validRecord(o),
  growth: (o) => str(o.childId) && ymd(o.date),
  milestones: (o) => str(o.childId) && str(o.itemId) && ['done', 'practicing', 'not_yet'].includes(String(o.status)),
  checkups: (o) => str(o.childId) && ['checkup', 'dental', 'vaccine'].includes(String(o.kind)) && str(o.round),
};

function once<T extends Base>(store: Store, col: Col): Promise<T[]> {
  return new Promise((res) => {
    let done = false;
    const u = store.subscribe<T>(col, (v) => {
      if (done) return;
      done = true;
      res(v);
      setTimeout(() => u(), 0);
    });
  });
}

function download(name: string, text: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function Settings({ onBack, prefs, setPrefs }: { onBack: () => void; prefs: Prefs; setPrefs: (p: Prefs) => void }) {
  const { store, family, kids, compareOn, toast, records, online } = useData();
  const [editKid, setEditKid] = useState<Child | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pending = records.filter((r) => r.pending).length;
  const stamp = toYMD(new Date());

  async function exportJson() {
    const out: Record<string, unknown[]> = {};
    for (const c of COLS) out[c] = (await once(store, c)).map(({ pending: _p, ...rest }) => rest);
    download(`ⓒ_성장노트_백업_${stamp}.json`, JSON.stringify({ app: 'twin-growth-note', v: 1, exportedAt: Date.now(), ...out }, null, 1), 'application/json');
  }
  async function exportCsv() {
    const rs = await once(store, 'records');
    const name = (id: string) => kids.find((k) => k.id === id)?.name ?? id;
    const rows = (rs as unknown as Record<string, unknown>[]).map((r) => ({
      시각: new Date(r.at as number).toLocaleString('ko-KR'),
      아이: (r.childIds as string[]).map(name).join('·'),
      종류: TYPE_LABEL[r.type as RecordType] ?? r.type,
      값: r.value,
      체온: r.temp,
      끝: r.endAt ? new Date(r.endAt as number).toLocaleString('ko-KR') : '',
      메모: r.note,
      기록: r.byName,
    }));
    download(`ⓒ_성장노트_기록_${stamp}.csv`, toCsv(rows), 'text/csv');
    const gs = await once(store, 'growth');
    const growthRows = (gs as unknown as Record<string, unknown>[]).map((g) => ({
      아이: name(g.childId as string),
      측정일: g.date,
      키cm: g.height_cm,
      몸무게kg: g.weight_kg,
      머리둘레cm: g.head_cm,
      백분위: g.pct,
      Z: g.z,
    }));
    download(`ⓒ_성장노트_성장_${stamp}.csv`, toCsv(growthRows), 'text/csv');
  }
  async function importJson(f: File) {
    try {
      const data = JSON.parse(await f.text());
      if (data.app !== 'twin-growth-note') throw new Error('성장노트 백업 파일이 아니에요.');
      let n = 0;
      let skipped = 0;
      for (const c of COLS) {
        const items = Array.isArray(data[c]) ? (data[c] as Base[]) : [];
        for (const item of items) {
          const { id, ...rest } = item ?? ({} as Base);
          if (typeof id === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(id) && VALID[c](rest as Record<string, unknown>)) {
            store.set(c, id, rest);
            n++;
          } else skipped++;
        }
      }
      toast(skipped ? `${n}건을 가져왔어요 (형식이 맞지 않는 ${skipped}건은 건너뜀)` : `${n}건을 가져왔어요`);
    } catch (e) {
      toast(e instanceof Error ? e.message : '가져오지 못했어요');
    }
  }
  async function shareInvite() {
    if (!family?.inviteSecret) return;
    const url = inviteLink(family.id, family.inviteSecret);
    try {
      if (navigator.share) await navigator.share({ title: '쌍둥이 성장노트 초대', text: '같이 기록해요', url });
      else {
        await navigator.clipboard.writeText(url);
        toast('초대 링크를 복사했어요');
      }
    } catch {
      /* 공유 취소 */
    }
  }

  return (
    <>
      <Top title="설정" onBack={onBack} />
      <main className="scr" style={{ gap: 0 }}>
        <span className="sec">가족</span>
        {store.mode === 'cloud' ? (
          <>
            {Object.entries(family?.members ?? {}).map(([uid, m]) => (
              <div key={uid} className="lrow">
                <span>
                  {m.name} <span className="muted sm">({m.role === 'dad' ? '아빠' : m.role === 'mom' ? '엄마' : '가족'})</span>
                </span>
                {uid === store.me.uid && <span className="chip">나</span>}
              </div>
            ))}
            {(family?.memberUids.length ?? 0) < 4 && (
              <div className="lrow">
                <span className="sm">배우자 초대 (링크를 카톡 등으로 보내기)</span>
                <button type="button" className="btn sm" onClick={shareInvite}>
                  초대 링크
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="note warn" style={{ marginTop: 8 }}>
            <Icon name="info" />
            <span>지금은 이 휴대폰에만 저장돼요 (부부 공유 안 됨). Firebase 를 연결하면 같은 기록을 부부가 함께 봐요. 연결 전 기록은 아래 “백업 파일”로 옮길 수 있어요.</span>
          </div>
        )}

        <span className="sec">아이</span>
        {kids.map((k) => (
          <div key={k.id} className="lrow">
            <span className="row">
              <ChildChip child={k} />
              <span className="sm muted">
                {k.birth} · {k.sex === 'M' ? '남' : '여'}
              </span>
            </span>
            <button type="button" className="btn sm" onClick={() => setEditKid(k)}>
              수정
            </button>
          </div>
        ))}

        <span className="sec">화면</span>
        {kids.length > 1 && (
          <div className="lrow">
            <span>쌍둥이 비교 보기 (홈 2분할·겹쳐 보기)</span>
            <Switch on={compareOn} onChange={(v) => store.updateSettings({ compareOn: v })} label="쌍둥이 비교 보기" />
          </div>
        )}
        <div className="lrow">
          <span>테마</span>
          <div style={{ width: 210 }}>
            <Seg
              label="테마"
              small
              value={prefs.theme}
              onChange={(v) => setPrefs({ ...prefs, theme: v })}
              options={[
                { value: 'auto', label: '자동' },
                { value: 'light', label: '밝게' },
                { value: 'dark', label: '어둡게' },
              ]}
            />
          </div>
        </div>
        <p className="xs muted" style={{ padding: '4px 0' }}>
          자동 = 휴대폰이 다크 모드이거나 밤 9시~아침 6시면 어둡게 (밤중 기록용)
        </p>
        <div className="lrow">
          <span>큰 글자</span>
          <Switch on={prefs.big} onChange={(v) => setPrefs({ ...prefs, big: v })} label="큰 글자" />
        </div>

        <span className="sec">데이터</span>
        <div className="lrow">
          <span>오프라인 저장</span>
          <span className="sm muted">{!online ? `오프라인 · ${pending}건 대기` : pending ? `${pending}건 올리는 중` : '모두 저장됨'}</span>
        </div>
        <div className="lrow">
          <span>내보내기 (엑셀용 CSV)</span>
          <button type="button" className="btn sm" onClick={exportCsv}>
            CSV
          </button>
        </div>
        <div className="lrow">
          <span>백업 파일 (JSON) 만들기</span>
          <button type="button" className="btn sm" onClick={exportJson}>
            백업
          </button>
        </div>
        <div className="lrow">
          <span>백업 파일 가져오기</span>
          <button type="button" className="btn sm" onClick={() => fileRef.current?.click()}>
            가져오기
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
        </div>
        <div className="note" style={{ marginTop: 12 }}>
          <Icon name="lock" />
          <span>기록과 사진은 우리 가족 계정만 볼 수 있어요. 공개 링크를 만들지 않고, 사진을 외부 AI 로 보내지 않아요. 백업 파일에는 아이 기록이 들어 있으니 공개된 곳에 올리지 마세요.</span>
        </div>
        {store.mode === 'cloud' && (
          <button type="button" className="btn" style={{ marginTop: 16 }} onClick={() => signOut()}>
            로그아웃
          </button>
        )}
        <p className="foot" style={{ marginTop: 16 }}>
          쌍둥이 성장노트 v0.2 · {store.mode === 'cloud' ? '클라우드 동기화' : '이 기기 저장'} · 성장 기준: {LMS_SOURCE}
        </p>
      </main>
      {editKid && <ChildSheet child={editKid} onClose={() => setEditKid(null)} />}
    </>
  );
}

export function ChildSheet({ child, onClose }: { child: Child; onClose: () => void }) {
  const { store, growth } = useData();
  const [f, setF] = useState(child);
  return (
    <Sheet title="아이 정보" onClose={onClose}>
      <ChildFields value={f} onChange={setF} />
      <button
        type="button"
        className="btn pri"
        disabled={!f.name.trim() || !f.birth || f.birth > toYMD(new Date())}
        onClick={() => {
          store.update('children', child.id, { name: f.name.trim(), birth: f.birth, sex: f.sex, color: f.color });
          // 생일·성별이 바뀌면 저장해 둔 백분위도 다시 계산한다 (홈 화면 숫자가 옛 기준으로 남지 않게)
          if (f.birth !== child.birth || f.sex !== child.sex) {
            const fixed = { ...child, birth: f.birth, sex: f.sex };
            growth.filter((g) => g.childId === child.id).forEach((g) => store.update('growth', g.id, computeGrowth(fixed, g)));
          }
          onClose();
        }}
      >
        저장
      </button>
    </Sheet>
  );
}

export function ChildFields<T extends Pick<Child, 'name' | 'birth' | 'sex' | 'color'>>({ value, onChange }: { value: T; onChange: (v: T) => void }) {
  return (
    <div className="col" style={{ gap: 10 }}>
      <label className="field">
        <span>이름</span>
        <input className="input" value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} />
      </label>
      <label className="field">
        <span>생년월일</span>
        <input className="input" type="date" value={value.birth} max={toYMD(new Date())} onChange={(e) => onChange({ ...value, birth: e.target.value })} />
      </label>
      <Seg label="성별" value={value.sex} onChange={(v) => onChange({ ...value, sex: v })} options={[{ value: 'M', label: '남아' }, { value: 'F', label: '여아' }]} />
      <Seg
        label="색"
        value={value.color}
        onChange={(v) => onChange({ ...value, color: v })}
        options={[
          { value: 'blue', label: '블루 (실선·동그라미)' },
          { value: 'orange', label: '오렌지 (점선·네모)' },
        ]}
      />
    </div>
  );
}
