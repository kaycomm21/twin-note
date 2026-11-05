// 영유아 건강검진 · 구강검진 일정 (예상 기간).
// ⚠️ 차수별 대상 월령은 국민건강보험공단 안내 기준으로 적었지만 제도는 바뀔 수 있다.
//    화면에는 "예상 · 공단 안내로 확인" 문구를 항상 같이 보여준다.
import { addMonths, daysBetween, type YMD } from './age';

export interface CheckupRound {
  id: string;
  kind: 'checkup' | 'dental';
  label: string;
  fromM: number; // 생후 개월 (이상)
  toM: number; // 생후 개월 (이 개월 차까지 포함)
  fromDays?: number; // 1차 검진처럼 일 단위인 경우
  toDays?: number;
}

export const ROUNDS: CheckupRound[] = [
  { id: 'c1', kind: 'checkup', label: '건강검진 1차', fromM: 0, toM: 1, fromDays: 14, toDays: 35 },
  { id: 'c2', kind: 'checkup', label: '건강검진 2차', fromM: 4, toM: 6 },
  { id: 'c3', kind: 'checkup', label: '건강검진 3차', fromM: 9, toM: 12 },
  { id: 'c4', kind: 'checkup', label: '건강검진 4차', fromM: 18, toM: 24 },
  { id: 'c5', kind: 'checkup', label: '건강검진 5차', fromM: 30, toM: 36 },
  { id: 'c6', kind: 'checkup', label: '건강검진 6차', fromM: 42, toM: 48 },
  { id: 'c7', kind: 'checkup', label: '건강검진 7차', fromM: 54, toM: 60 },
  { id: 'c8', kind: 'checkup', label: '건강검진 8차', fromM: 66, toM: 71 },
  { id: 'd1', kind: 'dental', label: '구강검진 1차', fromM: 18, toM: 29 },
  { id: 'd2', kind: 'dental', label: '구강검진 2차', fromM: 30, toM: 41 },
  { id: 'd3', kind: 'dental', label: '구강검진 3차', fromM: 42, toM: 53 },
  { id: 'd4', kind: 'dental', label: '구강검진 4차', fromM: 54, toM: 65 },
];

const addDays = (s: YMD, n: number): YMD => {
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
};

/** 차수의 예상 기간 [시작, 끝] (끝 = toM 개월 차의 마지막 날) */
export function roundWindow(birth: YMD, r: CheckupRound): { start: YMD; end: YMD } {
  if (r.fromDays !== undefined && r.toDays !== undefined) {
    return { start: addDays(birth, r.fromDays), end: addDays(birth, r.toDays) };
  }
  return { start: addMonths(birth, r.fromM), end: addDays(addMonths(birth, r.toM + 1), -1) };
}

export type WindowState = 'past' | 'now' | 'soon' | 'later';

export function windowState(birth: YMD, r: CheckupRound, today: YMD): WindowState {
  const w = roundWindow(birth, r);
  if (today > w.end) return 'past';
  if (today >= w.start) return 'now';
  return daysBetween(today, w.start) <= 60 ? 'soon' : 'later';
}

export const checkupDocId = (childId: string, roundId: string) => `${childId}_${roundId}`;

/** Google 캘린더 "일정 추가" 화면 링크 (하루 종일 일정). 로그인·권한 연동 없이 동작한다. */
export function googleCalendarUrl(title: string, date: YMD, details: string): string {
  const d = date.replace(/-/g, '');
  const next = addDays(date, 1).replace(/-/g, '');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${d}/${next}`, details });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/** .ics 파일 (삼성 캘린더 등 다른 캘린더 앱용) */
export function icsFile(title: string, date: YMD, details: string): string {
  const d = date.replace(/-/g, '');
  const next = addDays(date, 1).replace(/-/g, '');
  const esc = (s: string) => s.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//twin-growth-note//KO',
    'BEGIN:VEVENT',
    `UID:${d}-${Math.random().toString(16).slice(2)}@twin-growth-note`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${d}`,
    `DTEND;VALUE=DATE:${next}`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(details)}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
