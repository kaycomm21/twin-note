// 2017 소아청소년 성장도표 LMS 계산 (백분위·Z점수). 계산은 모두 기기 안에서만 — 외부 전송 없음.
import lmsJson from '../data/lms_kr2017.json';

export type Indicator = 'height' | 'weight' | 'head' | 'bmi';
export type Sex = 'M' | 'F';
type Row = [number, number, number, number]; // month, L, M, S

interface LmsFile {
  source: string;
  koreanFrom36m: boolean;
  data: Record<Indicator, Record<Sex, Row[]>>;
}
const LMS = lmsJson as unknown as LmsFile;

export const INDICATOR_LABEL: Record<Indicator, string> = {
  height: '키',
  weight: '몸무게',
  head: '머리둘레',
  bmi: 'BMI',
};
export const INDICATOR_UNIT: Record<Indicator, string> = { height: 'cm', weight: 'kg', head: 'cm', bmi: '' };

export interface Lms {
  L: number;
  M: number;
  S: number;
}

export function tableRange(ind: Indicator, sex: Sex): [number, number] {
  const rows = LMS.data[ind][sex];
  return [rows[0][0], rows[rows.length - 1][0]];
}

/** 월령(소수)에 맞는 L·M·S — 표 사이 월령은 선형 보간. 범위 밖이면 null. */
export function lmsAt(ind: Indicator, sex: Sex, ageMonths: number): Lms | null {
  const rows = LMS.data[ind][sex];
  const [lo, hi] = [rows[0][0], rows[rows.length - 1][0]];
  if (!(ageMonths >= lo && ageMonths <= hi)) return null;
  const i = Math.min(Math.floor(ageMonths - lo), rows.length - 2);
  const a = rows[i];
  const b = rows[i + 1];
  const t = (ageMonths - a[0]) / (b[0] - a[0]);
  return { L: a[1] + (b[1] - a[1]) * t, M: a[2] + (b[2] - a[2]) * t, S: a[3] + (b[3] - a[3]) * t };
}

/** 측정값 → Z점수 (LMS 공식). */
export function zFromLms(x: number, { L, M, S }: Lms): number {
  if (Math.abs(L) < 1e-9) return Math.log(x / M) / S;
  return (Math.pow(x / M, L) - 1) / (L * S);
}

/** Z점수 → 측정값. */
export function valueAtZ(z: number, { L, M, S }: Lms): number {
  if (Math.abs(L) < 1e-9) return M * Math.exp(S * z);
  return M * Math.pow(1 + L * S * z, 1 / L);
}

/**
 * 몸무게·BMI는 WHO 권고대로 |Z|>3 구간을 SD 간격으로 보정한다 (치우친 분포에서 극단값 과장 방지).
 * 키·머리둘레(L=1)는 보정이 필요 없다.
 */
export function zScore(ind: Indicator, x: number, lms: Lms): number {
  const z = zFromLms(x, lms);
  if (ind !== 'weight' && ind !== 'bmi') return z;
  if (z > 3) {
    const sd3 = valueAtZ(3, lms);
    const sd23 = sd3 - valueAtZ(2, lms);
    return 3 + (x - sd3) / sd23;
  }
  if (z < -3) {
    const sd3 = valueAtZ(-3, lms);
    const sd23 = valueAtZ(-2, lms) - sd3;
    return -3 + (x - sd3) / sd23;
  }
  return z;
}

/** 표준정규분포 누적확률 (Abramowitz–Stegun 26.2.17, 오차 < 7.5e-8). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const p =
    d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - p : p;
}

export interface GrowthResult {
  z: number;
  percentile: number; // 0~100
  /** 'who' = 2017 성장도표의 3세 미만 기준(WHO) / 'who-ref' = 3세 이상인데 한국 자료 미탑재라 WHO를 참고로 씀 */
  basis: 'who' | 'kr' | 'who-ref';
  /** 3 미만·97 초과일 때만 true — 화면에는 "다음 검진 때 의사와 이야기해 보세요"만 안내 */
  talkToDoctor: boolean;
}

export function assess(ind: Indicator, sex: Sex, ageMonths: number, value: number): GrowthResult | null {
  if (!(value > 0)) return null;
  const lms = lmsAt(ind, sex, ageMonths);
  if (!lms) return null;
  const z = zScore(ind, value, lms);
  const percentile = normalCdf(z) * 100;
  const basis = ageMonths < 36 ? 'who' : LMS.koreanFrom36m ? 'kr' : 'who-ref';
  return { z, percentile, basis, talkToDoctor: percentile < 3 || percentile > 97 };
}

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

/** 백분위 표시: "P55", 아주 끝은 "P<1"·"P>99". */
export function formatPercentile(p: number): string {
  if (p < 1) return 'P<1';
  if (p > 99) return 'P>99';
  return `P${Math.round(p)}`;
}

export const Z_P3 = -1.880794;
export const Z_P97 = 1.880794;

/** 차트 띠용: 월령 구간의 P3·P50·P97 곡선 점들. */
export function bandPoints(ind: Indicator, sex: Sex, fromM: number, toM: number, step = 1) {
  const pts: { m: number; p3: number; p50: number; p97: number }[] = [];
  for (let m = fromM; m <= toM + 1e-9; m += step) {
    const l = lmsAt(ind, sex, m);
    if (l) pts.push({ m, p3: valueAtZ(Z_P3, l), p50: l.M, p97: valueAtZ(Z_P97, l) });
  }
  return pts;
}

export const LMS_SOURCE = LMS.source;
export const KOREAN_FROM_36M = LMS.koreanFrom36m;
