import { describe, expect, it } from 'vitest';
import { parseVoice } from './voice';
import { countByType, duration, latest, relTime, sleepLine, sleepingNow, toCsv } from './records';
import { roundWindow, ROUNDS, windowState, googleCalendarUrl, icsFile } from './checkups';
import { bandFor, BANDS, DOMAINS } from './milestones';
import { pickPlays } from './plays';
import type { RecordItem } from '../types';

const kids = [
  { id: 'a', name: '하늘' },
  { id: 'b', name: '바다' },
];

describe('음성 기록 해석', () => {
  it('이름 + 낮잠 시작', () => {
    const g = parseVoice('바다 낮잠 시작', kids);
    expect(g).toMatchObject({ childIds: ['b'], type: 'sleep', sleepAction: 'start' });
  });
  it('둘 다 + 식사 + 잘 먹음', () => {
    expect(parseVoice('둘 다 점심 잘 먹음', kids)).toMatchObject({ childIds: ['a', 'b'], type: 'meal', value: '잘 먹음' });
  });
  it('이름이 없으면 둘 다로', () => {
    expect(parseVoice('기저귀 갈았어 대변', kids)).toMatchObject({ childIds: ['a', 'b'], type: 'diaper', value: '대변' });
  });
  it('깼어 → 잠 끝', () => {
    expect(parseVoice('하늘 일어났어', kids)).toMatchObject({ childIds: ['a'], type: 'sleep', sleepAction: 'end' });
  });
  it('체온 읽기', () => {
    expect(parseVoice('하늘 열 38.5도', kids)).toMatchObject({ type: 'symptom', value: '열', temp: 38.5 });
    expect(parseVoice('하늘 열 삼십팔도 아님 38도', kids).temp).toBe(38);
  });
  it('"약간" 은 약으로 오인하지 않는다', () => {
    expect(parseVoice('바다 약간 짜증', kids).type).toBe('mood');
    expect(parseVoice('바다 해열제 먹였어', kids).type).toBe('med');
  });
  it('모르는 문장은 특별한 순간', () => {
    expect(parseVoice('하늘가 처음으로 노래를 불렀다', kids)).toMatchObject({ type: 'moment', childIds: ['a'] });
  });
});

const H = 3_600_000;
const now = 1_800_000_000_000;
const rec = (p: Partial<RecordItem>): RecordItem => ({ id: Math.random().toString(), childIds: ['a'], type: 'meal', at: now - H, ...p });

describe('기록 요약', () => {
  it('자는 중 판단과 경과 시간', () => {
    const rs = [rec({ type: 'sleep', at: now - 40 * 60_000 }), rec({ type: 'sleep', at: now - 5 * H, endAt: now - 4 * H })];
    expect(sleepingNow(rs, 'a')).toBeDefined();
    expect(sleepLine(rs, 'a', now)).toBe('자는 중 · 40분째');
    expect(sleepLine(rs, 'b', now)).toBe('기록 없음');
  });
  it('깬 뒤 경과 시간은 끝난 시각 기준', () => {
    const rs = [rec({ type: 'sleep', at: now - 3 * H, endAt: now - 1 * H })];
    expect(sleepingNow(rs, 'a')).toBeUndefined();
    expect(sleepLine(rs, 'a', now)).toBe('깸 · 1시간 전');
  });
  it('둘 다 기록은 두 아이 모두에게 보인다', () => {
    const r = rec({ childIds: ['a', 'b'], at: now - 2 * H });
    expect(latest([r], 'b', ['meal'])).toBe(r);
  });
  it('시간 표시', () => {
    expect(duration(80 * 60_000)).toBe('1시간 20분');
    expect(relTime(now - 30_000, now)).toBe('방금');
    expect(relTime(now - 30 * H, now)).toBe('어제');
  });
  it('종류별 개수', () => {
    expect(countByType([rec({}), rec({ type: 'sleep' }), rec({})])).toMatchObject({ meal: 2, sleep: 1, diaper: 0 });
  });
  it('CSV 는 쉼표·따옴표를 이스케이프', () => {
    expect(toCsv([{ a: 'x,y', b: 'say "hi"' }])).toBe('a,b\r\n"x,y","say ""hi"""');
  });
});

describe('검진 일정', () => {
  const birth = '2024-03-10';
  const r5 = ROUNDS.find((r) => r.id === 'c5')!;
  it('5차(30~36개월) 예상 기간', () => {
    expect(roundWindow(birth, r5)).toEqual({ start: '2026-09-10', end: '2027-04-09' });
  });
  it('1차는 일 단위 (14~35일)', () => {
    expect(roundWindow(birth, ROUNDS[0])).toEqual({ start: '2024-03-24', end: '2024-04-14' });
  });
  it('상태', () => {
    expect(windowState(birth, r5, '2026-11-05')).toBe('now');
    expect(windowState(birth, ROUNDS.find((r) => r.id === 'c4')!, '2026-11-05')).toBe('past');
    expect(windowState(birth, ROUNDS.find((r) => r.id === 'c6')!, '2026-11-05')).toBe('later');
  });
  it('캘린더 링크·ics', () => {
    const u = googleCalendarUrl('검진', '2026-11-18', '메모');
    expect(u).toContain('dates=20261118%2F20261119');
    expect(icsFile('검진, 하늘', '2026-11-18', '')).toContain('SUMMARY:검진\\, 하늘');
  });
});

describe('발달 항목·놀이', () => {
  it('모든 구간에 6영역 항목이 있고 id 가 겹치지 않는다', () => {
    const ids = BANDS.flatMap((b) => DOMAINS.flatMap((d) => b.items[d.id].map((i) => i.id)));
    expect(new Set(ids).size).toBe(ids.length);
    BANDS.forEach((b) => DOMAINS.forEach((d) => expect(b.items[d.id].length).toBeGreaterThan(0)));
  });
  it('월령 구간 선택', () => {
    expect(bandFor(32).id).toBe('b30');
    expect(bandFor(36).id).toBe('b36');
    expect(bandFor(10).id).toBe('b24');
    expect(bandFor(60).id).toBe('b36');
  });
  it('두 아이 놀이가 겹치지 않는다', () => {
    const [a, b] = pickPlays([['cog'], ['cog']], new Date(2026, 10, 5));
    expect(a.domain).toBe('cog');
    expect(a.id).not.toBe(b.id);
  });
});
