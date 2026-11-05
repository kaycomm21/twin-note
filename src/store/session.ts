// 로그인 · 가족 만들기 · 초대 링크로 합류.
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { arrayUnion, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { Member } from '../types';
import { newId } from './store';

export function watchAuth(cb: (u: User | null) => void) {
  if (!auth) return () => {};
  return onAuthStateChanged(auth, cb);
}

export async function signInGoogle() {
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth!, provider);
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    // 홈 화면에 설치한 앱(PWA)에서는 팝업이 막히는 경우가 있어 화면 이동 방식으로 다시 시도
    if (code.includes('popup-blocked') || code.includes('operation-not-supported')) {
      await signInWithRedirect(auth!, provider);
      return;
    }
    throw e;
  }
}

export async function signInEmail(email: string, pw: string, create: boolean) {
  if (create) await createUserWithEmailAndPassword(auth!, email, pw);
  else await signInWithEmailAndPassword(auth!, email, pw);
}

export const signOut = () => (auth ? fbSignOut(auth) : Promise.resolve());

export async function myFamilyId(uid: string): Promise<string | null> {
  const s = await getDoc(doc(db!, 'users', uid));
  return (s.exists() && (s.data().familyId as string)) || null;
}

export async function createFamily(uid: string, member: Member): Promise<string> {
  const fid = newId();
  await setDoc(doc(db!, 'families', fid), {
    memberUids: [uid],
    members: { [uid]: member },
    inviteSecret: newId() + newId(),
    settings: { compareOn: true },
    createdAt: Date.now(),
  });
  await setDoc(doc(db!, 'users', uid), { familyId: fid });
  return fid;
}

/** 초대 코드 = "가족ID.비밀값" (초대 링크 ?join= 뒤에 붙는다) */
export function parseInvite(code: string): { fid: string; secret: string } | null {
  const m = code.trim().match(/^([A-Za-z0-9]{8,40})\.([A-Za-z0-9]{16,80})$/);
  return m ? { fid: m[1], secret: m[2] } : null;
}

export async function joinFamily(uid: string, code: string, member: Member): Promise<string> {
  const inv = parseInvite(code);
  if (!inv) throw new Error('초대 코드 형식이 맞지 않아요.');
  // 보안 규칙이 비밀값을 확인한다 (가족 문서는 합류 전엔 읽을 수 없음)
  await updateDoc(doc(db!, 'families', inv.fid), {
    memberUids: arrayUnion(uid),
    [`members.${uid}`]: member,
    joinSecret: inv.secret,
  });
  await setDoc(doc(db!, 'users', uid), { familyId: inv.fid });
  return inv.fid;
}

export function inviteLink(fid: string, secret: string) {
  return `${location.origin}${location.pathname}?join=${fid}.${secret}`;
}
