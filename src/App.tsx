import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { db, firebaseEnabled, storage } from './firebase';
import { CloudStore, LocalStore, type Store } from './store/store';
import { DataProvider, useData, type ToastMsg } from './store/DataContext';
import { myFamilyId, watchAuth } from './store/session';
import { Icon } from './components/ui';
import { QuickSheet, RecordEditor } from './components/RecordSheets';
import { Home } from './screens/Home';
import { Timeline } from './screens/Timeline';
import { Growth } from './screens/Growth';
import { Development } from './screens/Development';
import { Checkups } from './screens/Checkups';
import { Settings } from './screens/Settings';
import { ChildSetup, FamilySetup, Login } from './screens/Onboarding';
import type { RecordItem } from './types';

export type Tab = 'home' | 'timeline' | 'growth' | 'dev' | 'checkups' | 'settings';
export interface Prefs {
  theme: 'auto' | 'light' | 'dark';
  big: boolean;
}

const PKEY = 'tgn.prefs';
function loadPrefs(): Prefs {
  try {
    return { theme: 'auto', big: false, ...JSON.parse(localStorage.getItem(PKEY) || '{}') };
  } catch {
    return { theme: 'auto', big: false };
  }
}

/** 자동 = 휴대폰 다크 모드 또는 밤 9시~아침 6시 */
function useTheme(prefs: Prefs) {
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const h = new Date().getHours();
      const dark = prefs.theme === 'dark' || (prefs.theme === 'auto' && (mq.matches || h >= 21 || h < 6));
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.documentElement.dataset.big = prefs.big ? '1' : '0';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111317' : '#F6F5F1');
    };
    apply();
    mq.addEventListener('change', apply);
    const t = setInterval(apply, 60_000);
    return () => {
      mq.removeEventListener('change', apply);
      clearInterval(t);
    };
  }, [prefs]);
}

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'home', label: '홈', icon: 'home' },
  { id: 'timeline', label: '기록', icon: 'list' },
  { id: 'growth', label: '성장', icon: 'chart' },
  { id: 'dev', label: '발달', icon: 'dev' },
];

function Main({ prefs, setPrefs }: { prefs: Prefs; setPrefs: (p: Prefs) => void }) {
  const { kids, ready, family, store } = useData();
  const readTab = () => (location.hash.slice(1) as Tab) || 'home';
  const [tab, setTabState] = useState<Tab>(readTab());
  const [quick, setQuick] = useState(false);
  const [edit, setEdit] = useState<{ id: string; rec?: RecordItem } | null>(null);
  const setEditId = (id: string, rec?: RecordItem) => setEdit({ id, rec });

  useEffect(() => {
    const f = () => setTabState(readTab());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  // 기록에 표시할 내 이름은 가족 문서의 이름을 쓴다
  useEffect(() => {
    const m = family?.members?.[store.me.uid];
    if (m) store.me.name = m.name;
  }, [family, store]);

  const go = (t: Tab) => {
    if (t !== tab) location.hash = t;
    window.scrollTo(0, 0);
  };
  if (!ready) return <div className="center muted">불러오는 중…</div>;
  if (kids.length === 0) return <ChildSetup />;
  const back = () => (history.length > 1 ? history.back() : go('home'));

  return (
    <div className="app">
      {tab === 'home' && <Home go={go} onEdit={setEditId} />}
      {tab === 'timeline' && <Timeline onEdit={setEditId} />}
      {tab === 'growth' && <Growth />}
      {tab === 'dev' && <Development />}
      {tab === 'checkups' && <Checkups onBack={back} />}
      {tab === 'settings' && <Settings onBack={back} prefs={prefs} setPrefs={setPrefs} />}
      {(tab === 'home' || tab === 'timeline') && (
        <button type="button" className="fab" aria-label="기록하기" onClick={() => setQuick(true)}>
          <Icon name="plus" />
        </button>
      )}
      <nav className="tabbar" aria-label="하단 탭">
        {TABS.map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <Icon name={t.icon} />
            {t.label}
          </button>
        ))}
      </nav>
      {quick && <QuickSheet onClose={() => setQuick(false)} onEdit={(id) => setEditId(id)} />}
      {edit && <RecordEditor key={edit.id} id={edit.id} initial={edit.rec} onClose={() => setEdit(null)} />}
    </div>
  );
}

function Toast({ t, onDone }: { t: ToastMsg | null; onDone: () => void }) {
  useEffect(() => {
    if (!t) return;
    const id = setTimeout(onDone, 6000);
    return () => clearTimeout(id);
  }, [t, onDone]);
  if (!t) return null;
  return (
    <div className="toast" role="status">
      <span className="grow sm">{t.text}</span>
      {t.action && (
        <button type="button" className="btn sm" onClick={() => (t.action!.run(), onDone())}>
          {t.action.label}
        </button>
      )}
      {t.action2 && (
        <button type="button" className="btn sm" onClick={() => (t.action2!.run(), onDone())}>
          {t.action2.label}
        </button>
      )}
    </div>
  );
}

export default function App() {
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  const setPrefs = (p: Prefs) => {
    setPrefsState(p);
    localStorage.setItem(PKEY, JSON.stringify(p));
  };
  useTheme(prefs);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const showToast = useCallback((t: ToastMsg) => setToast(t), []);
  const clearToast = useCallback(() => setToast(null), []);

  return (
    <>
      {firebaseEnabled ? <CloudBoot prefs={prefs} setPrefs={setPrefs} onToast={showToast} /> : <LocalBoot prefs={prefs} setPrefs={setPrefs} onToast={showToast} />}
      <Toast t={toast} onDone={clearToast} />
    </>
  );
}

interface BootProps {
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  onToast: (t: ToastMsg) => void;
}

function LocalBoot({ prefs, setPrefs, onToast }: BootProps) {
  const store = useMemo(() => new LocalStore(), []);
  return (
    <DataProvider store={store} onToast={onToast}>
      <Main prefs={prefs} setPrefs={setPrefs} />
    </DataProvider>
  );
}

function CloudBoot({ prefs, setPrefs, onToast }: BootProps) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [fid, setFid] = useState<string | null | undefined>(undefined);
  const [err, setErr] = useState('');
  const storeRef = useRef<Store | null>(null);

  useEffect(() => watchAuth(setUser), []);
  const lookup = useCallback(() => {
    if (!user) return;
    setErr('');
    setFid(undefined);
    myFamilyId(user.uid)
      .then(setFid)
      .catch(() => setErr('가족 정보를 불러오지 못했어요. 처음 한 번은 인터넷 연결이 필요해요.'));
  }, [user]);
  useEffect(() => {
    if (user) lookup();
    else setFid(undefined);
  }, [user, lookup]);

  if (user === undefined) return <div className="center muted">불러오는 중…</div>;
  if (user === null) return <Login />;
  if (err)
    return (
      <main className="center">
        <p>{err}</p>
        <button type="button" className="btn pri" onClick={lookup}>
          다시 시도
        </button>
      </main>
    );
  if (fid === undefined) return <div className="center muted">불러오는 중…</div>;
  if (fid === null) return <FamilySetup uid={user.uid} defaultName={user.displayName ?? ''} onDone={setFid} />;

  if (!storeRef.current || storeRef.current.familyId !== fid || storeRef.current.me.uid !== user.uid) {
    storeRef.current = new CloudStore(db!, storage, { uid: user.uid, name: user.displayName || user.email?.split('@')[0] || '가족' }, fid, (m) =>
      onToast({ text: m.includes('permission') ? '권한이 없어요. 가족 계정으로 로그인했는지 확인해 주세요.' : `저장 문제: ${m}` }),
    );
  }
  return (
    <DataProvider store={storeRef.current} onToast={onToast}>
      <Main prefs={prefs} setPrefs={setPrefs} />
    </DataProvider>
  );
}
