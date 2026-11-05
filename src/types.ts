// 데이터 구조 — 기획서 §4 (families/{familyId}/...) 를 따른다.
import type { YMD } from './lib/age';
import type { Indicator, Sex } from './lib/growth';

export type Col = 'children' | 'records' | 'growth' | 'milestones' | 'checkups';

export interface Base {
  id: string;
  /** 기록한 사람 uid (로컬 모드는 'local') */
  by?: string;
  byName?: string;
  createdAt?: number;
  updatedAt?: number;
  /** 아직 서버에 안 올라간 쓰기 (화면 표시용, 저장하지 않음) */
  pending?: boolean;
}

export interface Child extends Base {
  name: string;
  birth: YMD;
  sex: Sex;
  color: 'blue' | 'orange';
  order: number;
}

export type RecordType = 'sleep' | 'meal' | 'diaper' | 'symptom' | 'med' | 'mood' | 'moment';

export interface RecordItem extends Base {
  childIds: string[];
  type: RecordType;
  /** 시작 시각 (ms) */
  at: number;
  /** 잠 끝난 시각 (ms) — 없으면 자는 중 */
  endAt?: number | null;
  /** 짧은 선택값 (예: 잘 먹음 / 대변 / 좋음) */
  value?: string;
  /** 체온 ℃ (증상) */
  temp?: number | null;
  note?: string;
}

export interface GrowthEntry extends Base {
  childId: string;
  date: YMD;
  height_cm?: number | null;
  weight_kg?: number | null;
  head_cm?: number | null;
  pct?: Partial<Record<Indicator, number>>;
  z?: Partial<Record<Indicator, number>>;
}

export type MilestoneStatus = 'done' | 'practicing' | 'not_yet';

export interface MilestoneEntry extends Base {
  childId: string;
  domain: DomainId;
  itemId: string;
  status: MilestoneStatus;
  observedAt: YMD;
  note?: string;
  mediaPath?: string | null;
  mediaType?: string | null;
}

export type DomainId = 'gross' | 'fine' | 'lang' | 'cog' | 'social' | 'self';

export interface CheckupEntry extends Base {
  childId: string;
  kind: 'checkup' | 'dental' | 'vaccine';
  /** 검진 차수 id 또는 접종 이름 */
  round: string;
  due?: YMD | null;
  bookedAt?: YMD | null;
  doneAt?: YMD | null;
  note?: string;
}

export interface FamilySettings {
  compareOn: boolean;
}

export interface Member {
  name: string;
  role: 'dad' | 'mom' | 'other';
}

export interface Family {
  id: string;
  memberUids: string[];
  members: Record<string, Member>;
  inviteSecret?: string;
  settings?: FamilySettings;
}

export interface Me {
  uid: string;
  name: string;
}
