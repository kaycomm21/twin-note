// v0.2 에서 고친 오류·새 계산의 회귀 테스트 (이름은 테스트용 — 실제 아이 정보 아님)
import { describe, expect, it } from 'vitest';
import { parseVoice } from './voice';
import { daySummary, dDay, inDay, isStaleSleep, sleepLine, sleepMsIn, sleepingNow, toCsv, validRecord, weekSummary } from './records';
import type { RecordItem } from '../types';

const kids = [
  { id: 'a', name: '하늘' },
  { id: 'b', name: '바다' },
];
const H = 3600_000;
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();
let seq = 0;
const rec = (p: Partial<RecordItem>): RecordItem => ({ id: `r${seq++}`, childIds: ['a'], type: 'meal', at: 0, ...p });

describe('음성: 오인식 줄이기', () => {
  it('"열심히"·"열었어"는 증상이 아니다', () => {
    expect(parseVoice('하늘 열심히 블록 쌓았어', kids).type).toBe('moment');
    expect(parseVoice('바다가 문을 열었어', kids).type).toBe('moment');
  });
  it('열이 난다는 말은 증상', () => {
    expect(parseVoice('하늘 열 나', kids)).toMatchObject({ type: 'symptom', value: '열' });
    expect(parseVoice('바다 열이 있어', kids)).toMatchObject({ type: 'symptom', value: '열' });
    expect(parseVoice('하늘 미열', kids)).toMatchObject({ type: 'symptom', value: '열' });
  });
  it('체온만 말해도 증상으로 적고 숫자를 읽는다', () => {
    expect(parseVoice('하늘 체온 38.5', kids)).toMatchObject({ type: 'symptom', value: '열', temp: 38.5 });
    expect(parseVoice('바다 37도 8부', kids)).toMatchObject({ type: 'symptom', temp: 37.8 });
    expect(parseVoice('하늘 38점 2도', kids)).toMatchObject({ type: 'symptom', temp: 38.2 });
  });
  it('"잠깐"·"쉬었어"·"반찬"·"토요일"에 속지 않는다', () => {
    expect(parseVoice('잠깐 산책 나갔다 왔어', kids).type).toBe('moment');
    expect(parseVoice('하늘 소파에서 쉬었어', kids).type).toBe('moment');
    expect(parseVoice('둘 다 반찬 잘 먹음', kids)).toMatchObject({ type: 'meal', value: '잘 먹음' });
    expect(parseVoice('토요일에 기침 조금', kids)).toMatchObject({ type: 'symptom', value: '기침' });
  });
  it('기존 문장은 그대로 동작', () => {
    expect(parseVoice('바다 낮잠 시작', kids)).toMatchObject({ childIds: ['b'], type: 'sleep', sleepAction: 'start' });
    expect(parseVoice('하늘 쉬 했어', kids)).toMatchObject({ type: 'diaper', value: '소변' });
    expect(parseVoice('바다 밥 반만 먹었어', kids)).toMatchObject({ type: 'meal', value: '조금' });
  });
});

describe('깬 시간을 안 적은 오래된 잠', () => {
  const now = at(2026, 11, 10, 12);
  it('16시간 넘게 "자는 중"이면 자는 중으로 보지 않는다', () => {
    const rs = [rec({ type: 'sleep', at: now - 40 * H, endAt: null })];
    expect(isStaleSleep(rs[0], now)).toBe(true);
    expect(sleepingNow(rs, 'a', now)).toBeUndefined();
    expect(sleepingNow(rs, 'a')).toBeDefined(); // now 없이 부르면 예전 동작
    expect(sleepLine(rs, 'a', now)).toBe('깬 시간 미입력 · 어제 잠듦');
    expect(sleepMsIn(rs, 'a', now - 48 * H, now, now)).toBe(0);
  });
  it('방금 잠든 것은 자는 중', () => {
    const rs = [rec({ type: 'sleep', at: now - 2 * H, endAt: null })];
    expect(sleepingNow(rs, 'a', now)).toBeDefined();
    expect(sleepLine(rs, 'a', now)).toBe('자는 중 · 2시간째');
  });
});

describe('하루 요약 (자정을 넘긴 밤잠 포함)', () => {
  const d0 = at(2026, 11, 10);
  const d1 = at(2026, 11, 11);
  const now = at(2026, 11, 12, 9);
  const night = rec({ type: 'sleep', at: at(2026, 11, 9, 21), endAt: at(2026, 11, 10, 7) });
  const nap = rec({ type: 'sleep', at: at(2026, 11, 10, 13), endAt: at(2026, 11, 10, 14, 30) });
  const rs = [
    night,
    nap,
    rec({ type: 'meal', at: at(2026, 11, 10, 8) }),
    rec({ type: 'meal', at: at(2026, 11, 10, 12), childIds: ['a', 'b'] }),
    rec({ type: 'diaper', at: at(2026, 11, 10, 9) }),
    rec({ type: 'symptom', at: at(2026, 11, 10, 20), temp: 38.4 }),
    rec({ type: 'meal', at: at(2026, 11, 11, 8) }),
  ];
  it('전날 밤에 시작한 잠도 그날 목록에 나온다', () => {
    expect(inDay(night, d0, d1, now)).toBe(true);
    expect(inDay(night, at(2026, 11, 9), d0, now)).toBe(true);
    expect(inDay(night, d1, at(2026, 11, 12), now)).toBe(false);
    expect(inDay(rs[2], d0, d1, now)).toBe(true);
    expect(inDay(rs[6], d0, d1, now)).toBe(false);
  });
  it('그날 잔 시간만 잘라서 더한다 (0~7시 7시간 + 낮잠 1시간 30분)', () => {
    expect(sleepMsIn(rs, 'a', d0, d1, now)).toBe(8.5 * H);
    expect(sleepMsIn(rs, 'b', d0, d1, now)).toBe(0);
  });
  it('아이별 건수와 최고 체온', () => {
    expect(daySummary(rs, 'a', d0, d1, now)).toEqual({ sleepMs: 8.5 * H, meal: 2, diaper: 1, symptom: 1, med: 0, maxTemp: 38.4 });
    expect(daySummary(rs, 'b', d0, d1, now)).toMatchObject({ meal: 1, diaper: 0, maxTemp: null });
  });
  it('7일 평균은 기록한 날만 분모로 쓴다', () => {
    const w = weekSummary(rs, 'a', '2026-11-11', now);
    // 11/9(밤잠 3시간), 11/10, 11/11 = 3일
    expect(w.days).toBe(3);
    expect(w.mealPerDay).toBeCloseTo(1);
    expect(w.sleepMsPerDay).toBeCloseTo((3 * H + 8.5 * H) / 3);
    expect(w.sickDays).toBe(1);
    expect(w.maxTemp).toBe(38.4);
    expect(weekSummary([], 'a', '2026-11-11', now)).toMatchObject({ days: 0, sleepMsPerDay: 0, mealPerDay: 0 });
  });
});

describe('안전 장치', () => {
  it('깨진 기록을 걸러낸다', () => {
    expect(validRecord(rec({ at: 1 }))).toBe(true);
    expect(validRecord({ type: 'meal', at: 1 })).toBe(false); // 아이 없음
    expect(validRecord({ childIds: ['a'], type: 'meal', at: NaN })).toBe(false);
    expect(validRecord({ childIds: ['a'], type: 'nope', at: 1 })).toBe(false);
    expect(validRecord({ childIds: [], type: 'meal', at: 1 })).toBe(false);
    expect(validRecord(null)).toBe(false);
  });
  it('CSV: 수식처럼 보이는 메모는 글자로 내보낸다', () => {
    const csv = toCsv([{ 메모: '=HYPERLINK("http://x")', Z: -1.2 }]);
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csv).toContain('-1.2');
  });
  it('D-day 표시', () => {
    expect(dDay(0)).toBe('D-Day');
    expect(dDay(3)).toBe('D-3');
    expect(dDay(-2)).toBe('D+2');
  });
});
