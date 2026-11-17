// 처음 화면들: 로그인 → 가족 만들기 / 초대 링크로 합류 → 아이 등록
// 아이 이름·생일은 코드에 넣지 않고 여기서 입력받아 가족 계정에만 저장한다.
import { useState } from 'react';
import { createFamily, joinFamily, parseInvite, signInEmail, signInGoogle } from '../store/session';
import { useData } from '../store/DataContext';
import { Seg } from '../components/ui';
import { toYMD } from '../lib/age';
import { ChildFields } from './Settings';
import type { Child, Member } from '../types';

const errMsg = (e: unknown) => {
  const code = (e as { code?: string }).code ?? '';
  if (code.includes('invalid-credential') || code.includes('wrong-password')) return '이메일 또는 비밀번호가 맞지 않아요.';
  if (code.includes('email-already-in-use')) return '이미 가입된 이메일이에요. “로그인”을 눌러 주세요.';
  if (code.includes('weak-password')) return '비밀번호는 6자 이상이어야 해요.';
  if (code.includes('permission-denied')) return '초대 링크가 맞지 않거나 만료됐어요. 배우자에게 새 링크를 받아 주세요.';
  if (code.includes('network')) return '인터넷 연결을 확인해 주세요.';
  if (code.includes('popup-closed')) return '로그인 창이 닫혔어요. 다시 눌러 주세요.';
  if (code.includes('unauthorized-domain')) return '이 주소는 Firebase 에 등록되지 않았어요 (설정 가이드 3단계).';
  return e instanceof Error ? e.message : '문제가 생겼어요. 다시 시도해 주세요.';
};

export function Login() {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    setErr('');
    try {
      await f();
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="center">
      <h1 className="big">쌍둥이 성장노트</h1>
      <p className="muted">기록은 3초, 해석은 자동. 우리 가족만 보는 육아 노트예요.</p>
      <button type="button" className="btn pri block" style={{ minHeight: 56 }} disabled={busy} onClick={() => run(signInGoogle)}>
        Google 계정으로 시작
      </button>
      <div className="card col">
        <span className="sm muted">또는 이메일</span>
        <input className="input" type="email" autoComplete="email" placeholder="이메일" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" type="password" autoComplete="current-password" placeholder="비밀번호 (6자 이상)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <div className="two">
          <button type="button" className="btn" disabled={busy || !email || !pw} onClick={() => run(() => signInEmail(email, pw, false))}>
            로그인
          </button>
          <button type="button" className="btn" disabled={busy || !email || !pw} onClick={() => run(() => signInEmail(email, pw, true))}>
            새로 가입
          </button>
        </div>
      </div>
      {err && <p role="alert" className="sm" style={{ color: 'var(--warn)' }}>{err}</p>}
    </main>
  );
}

export function FamilySetup({ uid, defaultName, onDone }: { uid: string; defaultName: string; onDone: (fid: string) => void }) {
  const urlCode = new URLSearchParams(location.search).get('join') ?? '';
  const [mode, setMode] = useState<'create' | 'join'>(urlCode ? 'join' : 'create');
  const [code, setCode] = useState(urlCode);
  const [name, setName] = useState(defaultName);
  const [role, setRole] = useState<Member['role']>('dad');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    setBusy(true);
    setErr('');
    try {
      const m = { name: name.trim() || (role === 'dad' ? '아빠' : role === 'mom' ? '엄마' : '가족'), role };
      const fid = mode === 'create' ? await createFamily(uid, m) : await joinFamily(uid, code, m);
      history.replaceState(null, '', location.pathname);
      onDone(fid);
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="center">
      <h1 className="big">가족 연결</h1>
      <Seg label="방법" value={mode} onChange={setMode} options={[{ value: 'create', label: '새 가족 만들기' }, { value: 'join', label: '초대받아 합류' }]} />
      <label className="field">
        <span>내 이름 (기록에 “누가 적었는지”로 표시)</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 아빠" />
      </label>
      <Seg label="역할" value={role} onChange={setRole} options={[{ value: 'dad', label: '아빠' }, { value: 'mom', label: '엄마' }, { value: 'other', label: '가족' }]} />
      {mode === 'join' && (
        <label className="field">
          <span>초대 코드 (초대 링크로 열면 자동 입력)</span>
          <input className="input" value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
      )}
      <button type="button" className="btn pri block" style={{ minHeight: 56 }} disabled={busy || (mode === 'join' && !parseInvite(code))} onClick={go}>
        {mode === 'create' ? '가족 만들기' : '합류하기'}
      </button>
      {mode === 'create' && <p className="xs muted">만든 뒤 설정 › 가족 › “초대 링크”를 배우자에게 보내면 같은 기록을 함께 봐요.</p>}
      {err && <p role="alert" className="sm" style={{ color: 'var(--warn)' }}>{err}</p>}
    </main>
  );
}

type NewChild = Pick<Child, 'name' | 'birth' | 'sex' | 'color'>;

export function ChildSetup() {
  const { store } = useData();
  const [list, setList] = useState<NewChild[]>([
    { name: '', birth: '', sex: 'M', color: 'blue' },
    { name: '', birth: '', sex: 'M', color: 'orange' },
  ]);
  const ok = list.length > 0 && list.every((c) => c.name.trim() && c.birth && c.birth <= toYMD(new Date()));
  return (
    <main className="center" style={{ justifyContent: 'flex-start', paddingTop: 40 }}>
      <h1 className="big">아이 등록</h1>
      <p className="sm muted">이름·생일은 가족 계정에만 저장돼요. 쌍둥이라면 두 번째 아이 생일도 같게 넣어 주세요.</p>
      {list.map((c, i) => (
        <div key={i} className="card col">
          <div className="row between">
            <span className="b">아이 {i + 1}</span>
            {list.length > 1 && (
              <button type="button" className="btn sm ghost" onClick={() => setList(list.filter((_, j) => j !== i))}>
                빼기
              </button>
            )}
          </div>
          <ChildFields
            value={c}
            onChange={(v) => {
              const next = list.map((x, j) => (j === i ? v : x));
              // 첫째 생일을 넣으면 둘째 생일이 비어 있을 때 같이 채움 (쌍둥이)
              if (i === 0 && v.birth && next[1] && !next[1].birth) next[1] = { ...next[1], birth: v.birth };
              setList(next);
            }}
          />
        </div>
      ))}
      {list.length < 2 && (
        <button type="button" className="btn" onClick={() => setList([...list, { name: '', birth: list[0]?.birth ?? '', sex: 'M', color: list[0]?.color === 'blue' ? 'orange' : 'blue' }])}>
          ＋ 아이 추가
        </button>
      )}
      <button
        type="button"
        className="btn pri block"
        style={{ minHeight: 56 }}
        disabled={!ok}
        onClick={() => list.forEach((c, i) => store.add('children', { ...c, name: c.name.trim(), order: i }))}
      >
        시작하기
      </button>
    </main>
  );
}
