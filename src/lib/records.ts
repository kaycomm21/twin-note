import type { RecordItem, RecordType } from '../types';

export const TYPE_LABEL: Record<RecordType, string> = {
  sleep: '잠',
  meal: '식사',
  diaper: '배변',
  symptom: '증상',
  med: '약',
  mood: '기분',
  moment: '특별한 순간',
};

/** 기록 상세에서 고르는 짧은 값 (선택 사항) */
export const TYPE_VALUES: Partial<Record<RecordType, string[]>> = {
  meal: ['잘 먹음', '보통', '조금', '안 먹음'],
  diaper: ['소변', '대변', '둘 다'],
  mood: ['좋음', '보통', '힘듦'],
  symptom: ['열', '기침', '콧물', '구토', '설사', '기타'],
};

export const QUICK_TYPES: { type: RecordType; label: string }[] = [
  { type: 'sleep', label: '잠' },
  { type: 'meal', label: '식사' },
  { type: 'diaper', label: '배변' },
  { type: 'symptom', label: '약·증상' },
  { type: 'mood', label: '기분' },
  { type: 'moment', label: '특별한 순간' },
];

const MIN = 60_000;

export function duration(ms: number): string {
  const m = Math.max(0, Math.round(ms / MIN));
  if (m < 60) return `${m}분`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}시간 ${r}분` : `${h}시간`;
}

export function relTime(at: number, now: number): string {
  const d = now - at;
  if (d < MIN) return '방금';
  if (d < 24 * 60 * MIN) return `${duration(d)} 전`;
  const days = Math.floor(d / (24 * 60 * MIN));
  return days === 1 ? '어제' : `${days}일 전`;
}

export function hhmm(at: number): string {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const has = (r: RecordItem, childId: string) => Array.isArray(r.childIds) && r.childIds.includes(childId);

/**
 * 지금 자는 중인 잠 기록 (끝 시각이 없는 가장 최근 것).
 * now 를 주면 깬 시간을 안 적은 오래된 잠(16시간 초과)은 "자는 중"으로 보지 않는다.
 */
export function sleepingNow(records: RecordItem[], childId: string, now?: number): RecordItem | undefined {
  const last = latest(records, childId, ['sleep']);
  if (!last || last.endAt) return undefined;
  if (now !== undefined && now - last.at > 16 * 60 * MIN) return undefined;
  return last;
}

export function latest(records: RecordItem[], childId: string, types: RecordType[]): RecordItem | undefined {
  let best: RecordItem | undefined;
  for (const r of records) {
    if (types.includes(r.type) && has(r, childId) && (!best || r.at > best.at)) best = r;
  }
  return best;
}

/** 로컬 날짜 하루의 [시작, 끝) ms */
export function dayRange(ymd: string): [number, number] {
  const [y, m, d] = ymd.split('-').map(Number);
  return [new Date(y, m - 1, d).getTime(), new Date(y, m - 1, d + 1).getTime()];
}

export function countByType(records: RecordItem[]): Record<RecordType, number> {
  const c = { sleep: 0, meal: 0, diaper: 0, symptom: 0, med: 0, mood: 0, moment: 0 } as Record<RecordType, number>;
  for (const r of records) c[r.type] += 1;
  return c;
}

/** 홈 카드 한 줄 요약 */
export function sleepLine(records: RecordItem[], childId: string, now: number): string {
  const s = sleepingNow(records, childId, now);
  if (s) return `자는 중 · ${duration(now - s.at)}째`;
  const last = latest(records, childId, ['sleep']);
  if (!last) return '기록 없음';
  if (!last.endAt) return `깬 시간 미입력 · ${relTime(last.at, now)} 잠듦`;
  return `깸 · ${relTime(last.endAt, now)}`;
}

export function lastLine(records: RecordItem[], childId: string, types: RecordType[], now: number): string {
  const r = latest(records, childId, types);
  if (!r) return '기록 없음';
  return `${r.value ? r.value + ' · ' : ''}${relTime(r.at, now)}`;
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const esc = (v: unknown) => {
    let s = v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    // 엑셀이 메모를 수식으로 실행하지 않게 (=, +, -, @ 로 시작하는 글자)
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\r\n');
}

/** 잠 기록이 이 시간(ms)보다 오래 "자는 중"이면 깬 시간을 안 적은 것으로 본다 */
export const STALE_SLEEP_MS = 16 * 60 * MIN;

export function isStaleSleep(r: RecordItem, now: number): boolean {
  return r.type === 'sleep' && !r.endAt && now - r.at > STALE_SLEEP_MS;
}

/** 기록이 [d0, d1) 구간에 걸치는지. 잠은 시작~끝(자는 중이면 지금까지)이 겹치면 포함한다 (자정을 넘긴 밤잠). */
export function inDay(r: RecordItem, d0: number, d1: number, now: number): boolean {
  if (!Number.isFinite(r.at)) return false;
  if (r.type !== 'sleep') return r.at >= d0 && r.at < d1;
  const end = r.endAt ?? (isStaleSleep(r, now) ? r.at : now);
  return r.at < d1 && (r.at >= d0 || end > d0);
}

/** [d0, d1) 안에서 잔 시간(ms). 구간 밖으로 넘친 부분은 잘라낸다. 깬 시간을 안 적은 오래된 잠은 세지 않는다. */
export function sleepMsIn(records: RecordItem[], childId: string, d0: number, d1: number, now: number): number {
  let sum = 0;
  for (const r of records) {
    if (r.type !== 'sleep' || !has(r, childId) || !Number.isFinite(r.at)) continue;
    if (isStaleSleep(r, now)) continue;
    const end = Math.min(r.endAt ?? now, d1);
    const start = Math.max(r.at, d0);
    if (end > start) sum += end - start;
  }
  return sum;
}

export interface DaySummary {
  sleepMs: number;
  meal: number;
  diaper: number;
  symptom: number;
  med: number;
  /** 그날 적힌 가장 높은 체온 */
  maxTemp: number | null;
}

export function daySummary(records: RecordItem[], childId: string, d0: number, d1: number, now: number): DaySummary {
  const s: DaySummary = { sleepMs: sleepMsIn(records, childId, d0, d1, now), meal: 0, diaper: 0, symptom: 0, med: 0, maxTemp: null };
  for (const r of records) {
    if (!has(r, childId) || !(r.at >= d0 && r.at < d1)) continue;
    if (r.type === 'meal' || r.type === 'diaper' || r.type === 'symptom' || r.type === 'med') s[r.type] += 1;
    if (typeof r.temp === 'number' && (s.maxTemp === null || r.temp > s.maxTemp)) s.maxTemp = r.temp;
  }
  return s;
}

export interface WeekSummary {
  /** 기록이 하나라도 있는 날 수 (평균의 분모) */
  days: number;
  sleepMsPerDay: number;
  mealPerDay: number;
  diaperPerDay: number;
  /** 증상·약 기록이 있는 날 수 */
  sickDays: number;
  maxTemp: number | null;
}

/** endYmd 를 포함한 최근 n일 요약. 기록이 없는 날은 평균에서 뺀다 (안 적은 날 때문에 평균이 낮아지지 않게). */
export function weekSummary(records: RecordItem[], childId: string, endYmd: string, now: number, n = 7): WeekSummary {
  const [y, m, d] = endYmd.split('-').map(Number);
  let days = 0;
  let sleep = 0;
  let meal = 0;
  let diaper = 0;
  let sickDays = 0;
  let maxTemp: number | null = null;
  for (let i = 0; i < n; i++) {
    const d0 = new Date(y, m - 1, d - i).getTime();
    const d1 = new Date(y, m - 1, d - i + 1).getTime();
    const s = daySummary(records, childId, d0, d1, now);
    if (!(s.sleepMs || s.meal || s.diaper || s.symptom || s.med)) continue;
    days += 1;
    sleep += s.sleepMs;
    meal += s.meal;
    diaper += s.diaper;
    if (s.symptom || s.med) sickDays += 1;
    if (s.maxTemp !== null && (maxTemp === null || s.maxTemp > maxTemp)) maxTemp = s.maxTemp;
  }
  const per = (v: number) => (days ? v / days : 0);
  return { days, sleepMsPerDay: per(sleep), mealPerDay: per(meal), diaperPerDay: per(diaper), sickDays, maxTemp };
}

/** 오늘 기준 D-day 표시: 오늘 "D-Day", 미래 "D-3", 과거 "D+2" */
export function dDay(diffDays: number): string {
  return diffDays === 0 ? 'D-Day' : diffDays > 0 ? `D-${diffDays}` : `D+${-diffDays}`;
}

const KNOWN_TYPES: RecordType[] = ['sleep', 'meal', 'diaper', 'symptom', 'med', 'mood', 'moment'];

/** 백업 가져오기·화면 표시 전에 기록 모양을 확인한다 (깨진 기록 하나가 화면 전체를 멈추지 않게). */
export function validRecord(r: unknown): r is RecordItem {
  const o = r as Partial<RecordItem> | null;
  return Boolean(
    o &&
      Array.isArray(o.childIds) &&
      o.childIds.length > 0 &&
      o.childIds.every((c) => typeof c === 'string') &&
      KNOWN_TYPES.includes(o.type as RecordType) &&
      typeof o.at === 'number' &&
      Number.isFinite(o.at) &&
      (o.endAt === undefined || o.endAt === null || (typeof o.endAt === 'number' && Number.isFinite(o.endAt))),
  );
}
