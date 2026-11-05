// Firebase 연결. 설정값은 .env.local (git 에 올라가지 않음) 에서만 읽는다.
// 설정이 없으면 앱은 "이 기기에만 저장" 모드로 동작한다.
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const firebaseEnabled = Boolean(config.apiKey && config.projectId && config.appId);
/**
 * 사진·영상 첨부 기능 스위치. 2026-11-05 사용자 결정: Spark(무료) 유지 → 사진 첨부 끔.
 * (Cloud Storage for Firebase 는 2026-02-03 부터 Blaze 요금제 필요)
 * 다시 켜려면: Blaze 전환 + Storage 시작 → 이 값을 true → .env.local 에 VITE_FIREBASE_STORAGE_BUCKET → npm run deploy:storage-rules
 */
export const MEDIA_FEATURE = false;
export const storageEnabled = MEDIA_FEATURE && firebaseEnabled && Boolean(config.storageBucket);

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;
let storage: FirebaseStorage | undefined;

if (firebaseEnabled) {
  app = initializeApp(config);
  auth = getAuth(app);
  // 오프라인 퍼시스턴스: 인터넷이 끊겨도 기록이 기기에 저장되고, 연결되면 자동으로 올라간다.
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (storageEnabled) storage = getStorage(app);
}

export { app, auth, db, storage };
