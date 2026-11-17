import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CheckupEntry, Child, Family, GrowthEntry, MilestoneEntry, RecordItem } from '../types';
import type { Store } from './store';
import { validRecord } from '../lib/records';

export interface ToastMsg {
  text: string;
  action?: { label: string; run: () => void };
  action2?: { label: string; run: () => void };
}

interface Data {
  store: Store;
  family: Family | null;
  compareOn: boolean;
  kids: Child[];
  /** 최근 7일 기록 (오래된 날짜는 타임라인에서 그날 것만 따로 불러온다 — Spark 무료 읽기 한도 절약) */
  records: RecordItem[];
  growth: GrowthEntry[];
  milestones: MilestoneEntry[];
  checkups: CheckupEntry[];
  now: number;
  toast: (t: ToastMsg | string) => void;
  online: boolean;
  /** 아이 목록을 한 번이라도 받았는지 (첫 화면 깜빡임 방지) */
  ready: boolean;
}

const Ctx = createContext<Data | null>(null);
export const RECENT_DAYS = 7;

export function DataProvider({ store, children, onToast }: { store: Store; children: ReactNode; onToast: (t: ToastMsg) => void }) {
  const [family, setFamily] = useState<Family | null>(null);
  const [kids, setKids] = useState<Child[]>([]);
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [growth, setGrowth] = useState<GrowthEntry[]>([]);
  const [milestones, setMilestones] = useState<MilestoneEntry[]>([]);
  const [checkups, setCheckups] = useState<CheckupEntry[]>([]);
  const [now, setNow] = useState(Date.now());
  const [online, setOnline] = useState(navigator.onLine);
  const [ready, setReady] = useState(false);
  const since = useRef(Date.now() - RECENT_DAYS * 86400000);

  useEffect(() => {
    const u = [
      store.subscribeFamily(setFamily),
      store.subscribe<Child>('children', (v) => {
        setKids([...v].sort((a, b) => a.order - b.order));
        setReady(true);
      }),
      // 모양이 깨진 기록(잘못된 백업 등)은 화면에서 뺀다 — 하나 때문에 앱 전체가 멈추지 않게
      store.subscribe<RecordItem>('records', (v) => setRecords(v.filter(validRecord)), { field: 'at', from: since.current }),
      store.subscribe<GrowthEntry>('growth', setGrowth),
      store.subscribe<MilestoneEntry>('milestones', setMilestones),
      store.subscribe<CheckupEntry>('checkups', setCheckups),
    ];
    const t = setInterval(() => setNow(Date.now()), 30_000);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      u.forEach((f) => f());
      clearInterval(t);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [store]);

  const toast = useCallback((t: ToastMsg | string) => onToast(typeof t === 'string' ? { text: t } : t), [onToast]);

  const value = useMemo<Data>(
    () => ({
      store,
      family,
      compareOn: family?.settings?.compareOn ?? true,
      kids,
      records,
      growth,
      milestones,
      checkups,
      now,
      toast,
      online,
      ready,
    }),
    [store, family, kids, records, growth, milestones, checkups, now, toast, online, ready],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): Data {
  const v = useContext(Ctx);
  if (!v) throw new Error('DataProvider 밖에서 useData 사용');
  return v;
}
