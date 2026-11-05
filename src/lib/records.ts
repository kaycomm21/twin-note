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

export const has = (r: RecordItem, childId: string) => r.childIds.includes(childId);

/** 지금 자는 중인 잠 기록 (끝 시각이 없는 가장 최근 것) */
export function sleepingNow(records: RecordItem[], childId: string): RecordItem | undefined {
  const last = latest(records, childId, ['sleep']);
  return last && !last.endAt ? last : undefined;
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
  const s = sleepingNow(records, childId);
  if (s) return `자는 중 · ${duration(now - s.at)}째`;
  const last = latest(records, childId, ['sleep']);
  if (!last) return '기록 없음';
  return `깸 · ${relTime(last.endAt ?? last.at, now)}`;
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
    const s = v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\r\n');
}
