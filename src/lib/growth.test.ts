import { describe, expect, it } from 'vitest';
import { assess, bmi, formatPercentile, lmsAt, normalCdf, valueAtZ, zScore, Z_P3 } from './growth';
import { addMonths, ageLabel, ageMonthsExact, ageParts } from './age';

// 기대값 출처: WHO z-score 표의 SD 열 (소수 1자리 반올림 값) — 그래서 허용 오차 0.06
describe('LMS 값', () => {
  it('남아 32개월 키 L·M·S 가 WHO 표와 같다', () => {
    expect(lmsAt('height', 'M', 32)).toEqual({ L: 1, M: 93.3753, S: 0.03761 });
  });
  it('표 사이 월령은 보간된다', () => {
    const a = lmsAt('height', 'M', 32)!;
    const b = lmsAt('height', 'M', 33)!;
    expect(lmsAt('height', 'M', 32.5)!.M).toBeCloseTo((a.M + b.M) / 2, 6);
  });
  it('범위 밖은 null', () => {
    expect(lmsAt('bmi', 'M', 12)).toBeNull(); // BMI 표는 24개월부터
    expect(lmsAt('height', 'F', 61)).toBeNull();
  });
});

describe('Z점수 — WHO 표 SD 열과 비교', () => {
  const cases: [Parameters<typeof lmsAt>[0], 'M' | 'F', number, number, number][] = [
    ['height', 'M', 32, 86.4, -2],
    ['height', 'M', 32, 100.4, 2],
    ['weight', 'F', 30, 10.0, -2],
    ['weight', 'F', 30, 16.5, 2],
    ['head', 'M', 36, 52.3, 2],
    ['bmi', 'M', 32, 13.5, -2],
    ['weight', 'M', 32, 17.4, 2],
  ];
  it.each(cases)('%s %s %d개월 %f → Z≈%d', (ind, sex, m, x, z) => {
    expect(zScore(ind, x, lmsAt(ind, sex, m)!)).toBeCloseTo(z, 1);
  });
  it('중앙값은 Z=0, 백분위 50', () => {
    const r = assess('height', 'M', 32, 93.3753)!;
    expect(r.z).toBeCloseTo(0, 6);
    expect(r.percentile).toBeCloseTo(50, 4);
  });
  it('valueAtZ 는 zFromLms 의 역함수', () => {
    const l = lmsAt('weight', 'F', 30)!;
    expect(zScore('weight', valueAtZ(1.3, l), l)).toBeCloseTo(1.3, 6);
  });
  it('몸무게 Z>3 은 SD 간격으로 보정 (WHO 권고)', () => {
    const l = lmsAt('weight', 'M', 32)!;
    const sd3 = valueAtZ(3, l);
    const sd2 = valueAtZ(2, l);
    expect(zScore('weight', sd3 + (sd3 - sd2), l)).toBeCloseTo(4, 6);
  });
});

describe('백분위', () => {
  it('정규분포 누적확률', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 7);
    expect(normalCdf(1.959964)).toBeCloseTo(0.975, 6);
    expect(normalCdf(Z_P3) * 100).toBeCloseTo(3, 3);
  });
  it('3 미만·97 초과만 "검진 때 상담" 안내 대상', () => {
    const l = lmsAt('height', 'M', 32)!;
    expect(assess('height', 'M', 32, valueAtZ(-2, l))!.talkToDoctor).toBe(true);
    expect(assess('height', 'M', 32, valueAtZ(-1.5, l))!.talkToDoctor).toBe(false);
    expect(assess('height', 'M', 32, valueAtZ(2.1, l))!.talkToDoctor).toBe(true);
  });
  it('기준 표시: 36개월 미만 WHO, 이상은 한국 자료 미탑재 시 참고', () => {
    expect(assess('height', 'M', 32, 93)!.basis).toBe('who');
    expect(assess('height', 'M', 40, 100)!.basis).toBe('who-ref');
  });
  it('잘못된 값은 null', () => {
    expect(assess('height', 'M', 32, 0)).toBeNull();
    expect(assess('height', 'M', 32, NaN)).toBeNull();
  });
  it('표시 형식', () => {
    expect(formatPercentile(55.4)).toBe('P55');
    expect(formatPercentile(0.3)).toBe('P<1');
    expect(formatPercentile(99.6)).toBe('P>99');
  });
  it('BMI 계산', () => {
    expect(bmi(14, 93)).toBeCloseTo(16.187, 3);
  });
});

describe('월령', () => {
  it('2024-03-10생, 2026-11-05 = 생후 31개월 26일', () => {
    expect(ageLabel('2024-03-10', '2026-11-05')).toBe('생후 31개월 26일');
  });
  it('생일과 같은 날짜에 개월 수가 오른다', () => {
    expect(ageParts('2024-03-10', '2026-11-10')).toEqual({ months: 32, days: 0 });
    expect(ageParts('2024-03-10', '2026-11-09')).toEqual({ months: 31, days: 30 });
  });
  it('말일 처리 (1/31 + 1개월 = 2월 말)', () => {
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2025-01-31', 1)).toBe('2025-02-28');
    expect(ageParts('2024-01-31', '2024-02-29')).toEqual({ months: 1, days: 0 });
  });
  it('WHO 방식 소수 월령', () => {
    expect(ageMonthsExact('2024-03-10', '2024-03-10')).toBe(0);
    expect(ageMonthsExact('2024-01-01', '2025-01-01')).toBeCloseTo(366 / 30.4375, 9);
  });
});
