// 날짜·월령 계산. 모든 날짜는 'YYYY-MM-DD' 문자열(현지 날짜)로 다룬다 — 시간대 때문에 하루가 밀리지 않게.

export type YMD = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toYMD(d: Date): YMD {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseYMD(s: YMD): { y: number; m: number; d: number } {
  const [y, m, d] = s.split('-').map(Number);
  return { y, m, d };
}

function utcDays(s: YMD): number {
  const { y, m, d } = parseYMD(s);
  return Date.UTC(y, m - 1, d) / 86400000;
}

export function daysBetween(from: YMD, to: YMD): number {
  return Math.round(utcDays(to) - utcDays(from));
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** 월 더하기. 말일 넘침은 그 달 말일로 맞춘다 (1/31 + 1개월 = 2/28 또는 2/29). */
export function addMonths(s: YMD, n: number): YMD {
  const { y, m, d } = parseYMD(s);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${pad(nm)}-${pad(Math.min(d, daysInMonth(ny, nm)))}`;
}

/** "생후 n개월 n일" (한국 육아 앱 관습: 생일과 같은 날짜에 개월 수가 오른다). */
export function ageParts(birth: YMD, on: YMD): { months: number; days: number } {
  const b = parseYMD(birth);
  const t = parseYMD(on);
  let months = (t.y - b.y) * 12 + (t.m - b.m);
  if (addMonths(birth, months) > on) months -= 1;
  if (months < 0) return { months: 0, days: 0 };
  return { months, days: daysBetween(addMonths(birth, months), on) };
}

export function ageLabel(birth: YMD, on: YMD): string {
  const { months, days } = ageParts(birth, on);
  return `생후 ${months}개월 ${days}일`;
}

/** 성장도표 계산용 소수 월령 (WHO 방식: 일수 / 30.4375). */
export function ageMonthsExact(birth: YMD, on: YMD): number {
  return daysBetween(birth, on) / 30.4375;
}
