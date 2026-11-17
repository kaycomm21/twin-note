// 음성 기록: 브라우저 음성인식(ko-KR) 결과 문장 → 아이·기록 종류 추정.
// 추정이 틀릴 수 있으니 저장 전에 화면에 보여주고, 저장 후에도 바로 고칠 수 있게 한다.
import type { RecordType } from '../types';

export interface VoiceGuess {
  childIds: string[];
  type: RecordType;
  value?: string;
  sleepAction?: 'start' | 'end';
  temp?: number;
  note: string;
}

/** "열"은 열심히·열었어 같은 말에도 들어 있어서, 열이 난다는 뜻일 때만 잡는다 */
const FEVER = /(고열|미열|체온|열감|열이? ?(?:나|났|있|올|내|떨|\d)|열$|\d ?도)/;

const RULES: { type: RecordType; words: RegExp; value?: (t: string) => string | undefined }[] = [
  { type: 'med', words: /(약 ?(먹|줬|복용|발랐|바름)|해열제|시럽|항생제|연고|투약)/ },
  {
    type: 'symptom',
    words: new RegExp(`(${FEVER.source}|기침|콧물|토했|구토|설사|아파|아프|증상|발진)`),
    value: (t) => (FEVER.test(t) ? '열' : /기침/.test(t) ? '기침' : /콧물/.test(t) ? '콧물' : /(토했|구토)/.test(t) ? '구토' : /설사/.test(t) ? '설사' : undefined),
  },
  {
    type: 'sleep',
    words: /(잠(?!깐|시|바|옷|금)|잤|자요|자기|재웠|재움|깼|깸|일어났|기상)/,
  },
  {
    type: 'diaper',
    words: /(똥|대변|소변|쉬(?!었|는|고|어|운|워)|기저귀|배변|응가)/,
    value: (t) => (/(똥|대변|응가)/.test(t) && /(소변|쉬(?!었|는|고|어|운|워))/.test(t) ? '둘 다' : /(똥|대변|응가)/.test(t) ? '대변' : '소변'),
  },
  {
    type: 'meal',
    words: /(먹|식사|밥|우유|간식|아침|점심|저녁|이유식)/,
    value: (t) => (/(안 ?먹|거부)/.test(t) ? '안 먹음' : /(잘 ?먹|다 ?먹|많이)/.test(t) ? '잘 먹음' : /(조금|반만|반 ?정도|절반)/.test(t) ? '조금' : undefined),
  },
  {
    type: 'mood',
    words: /(기분|웃|울|짜증|떼|신났|즐거)/,
    value: (t) => (/(울|짜증|떼)/.test(t) ? '힘듦' : /(웃|신났|즐거|좋)/.test(t) ? '좋음' : undefined),
  },
];

export function parseVoice(text: string, children: { id: string; name: string }[]): VoiceGuess {
  const t = text.replace(/\s+/g, ' ').trim();
  let childIds = children.filter((c) => c.name && t.includes(c.name)).map((c) => c.id);
  // 이름 끝 글자만 부르는 경우 (예: "하늘아" 는 위에서 잡힘, "우" 같은 한 글자는 오탐이 많아 쓰지 않음)
  if (/(둘 ?다|둘이|같이|모두|쌍둥이)/.test(t) || childIds.length === 0) childIds = children.map((c) => c.id);
  const rule = RULES.find((r) => r.words.test(t));
  const type = rule?.type ?? 'moment';
  const g: VoiceGuess = { childIds, type, note: t };
  const v = rule?.value?.(t);
  if (v) g.value = v;
  if (type === 'sleep') g.sleepAction = /(깼|깸|일어났|기상)/.test(t) ? 'end' : 'start';
  // "38.5도", "38점 5도", "38도 5부", "체온 38.5" 를 모두 읽는다
  const temp = t.match(/(3[5-9]|4[0-2])(?:[.점] ?(\d))?\s*도(?: ?(\d) ?부)?/) ?? t.match(/(3[5-9]|4[0-2])[.점] ?(\d)/);
  if (temp && (type === 'symptom' || type === 'med')) g.temp = Number(`${temp[1]}.${temp[2] ?? temp[3] ?? 0}`);
  return g;
}

/* 브라우저 음성인식 (크롬·삼성 인터넷 지원, 지원 안 되면 버튼을 숨긴다) */
interface SR {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type SRCtor = new () => SR;

export function speechSupported(): boolean {
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function listenOnce(onText: (t: string) => void, onError: (msg: string) => void, onEnd: () => void): () => void {
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  const C = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!C) {
    onError('이 브라우저는 음성 인식을 지원하지 않아요.');
    onEnd();
    return () => {};
  }
  const r = new C();
  r.lang = 'ko-KR';
  r.interimResults = false;
  r.maxAlternatives = 1;
  r.onresult = (e) => onText(e.results[0][0].transcript);
  r.onerror = (e) => onError(e.error === 'not-allowed' ? '마이크 권한을 허용해 주세요.' : e.error === 'network' ? '음성 인식은 인터넷 연결이 필요해요.' : '잘 못 들었어요. 다시 말해 주세요.');
  r.onend = onEnd;
  r.start();
  return () => r.stop();
}
