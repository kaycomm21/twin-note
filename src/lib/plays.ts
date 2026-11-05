// 이번 주 놀이 (홈 카드용 1개씩). 집에 있는 물건 · 5~15분 · 쌍둥이 함께 버전.
// 2차(S1)에서 상세 카드 화면으로 확장한다.
import type { DomainId } from '../types';

export interface Play {
  id: string;
  title: string;
  domain: DomainId;
  minutes: number;
  stuff: string;
  twins: string;
}

export const PLAYS: Play[] = [
  { id: 'p1', title: '양말 짝 맞추기', domain: 'cog', minutes: 10, stuff: '색이 다른 양말 5켤레, 바구니', twins: '한 명은 짝을 찾고 한 명은 바구니에 담기, 다 담으면 역할 바꾸기' },
  { id: 'p2', title: '이불 터널 기어가기', domain: 'gross', minutes: 15, stuff: '식탁 의자 2개, 이불', twins: '한 명이 먼저 들어가면 반대쪽에서 “까꿍”으로 맞이하기' },
  { id: 'p3', title: '빨래집게 꽂기', domain: 'fine', minutes: 10, stuff: '빨래집게, 종이 상자', twins: '상자 양쪽에서 동시에 꽂고 개수 세어 보기' },
  { id: 'p4', title: '그림책 속 물건 찾기', domain: 'lang', minutes: 10, stuff: '그림책 1권', twins: '번갈아 가며 “○○ 어디 있지?” 문제 내기' },
  { id: 'p5', title: '인형 병원 놀이', domain: 'social', minutes: 15, stuff: '인형, 손수건, 빈 약병', twins: '의사와 보호자 역할을 정하고 바꿔 보기' },
  { id: 'p6', title: '내 컵 내가 챙기기', domain: 'self', minutes: 5, stuff: '아이 컵, 물', twins: '각자 자기 색 컵을 찾아 식탁에 놓기' },
  { id: 'p7', title: '두 발 점프 징검다리', domain: 'gross', minutes: 10, stuff: '방석이나 신문지 5장', twins: '한 명씩 차례로 건너고 응원해 주기' },
  { id: 'p8', title: '크다 작다 상자 나누기', domain: 'cog', minutes: 10, stuff: '크기가 다른 장난감, 상자 2개', twins: '한 명은 큰 것, 한 명은 작은 것 담당' },
  { id: 'p9', title: '반죽 동글동글', domain: 'fine', minutes: 15, stuff: '밀가루 반죽 또는 클레이', twins: '같이 공을 만들어 누가 더 많이 만드나 보다 함께 탑 쌓기' },
  { id: 'p10', title: '오늘 뭐 했지? 이야기', domain: 'lang', minutes: 5, stuff: '없음 (자기 전)', twins: '한 명이 한 가지씩 번갈아 말하기' },
  { id: 'p11', title: '차례차례 공 굴리기', domain: 'social', minutes: 10, stuff: '공 1개', twins: '“내 차례, 네 차례” 말하며 주고받기' },
  { id: 'p12', title: '혼자 신발 신기 놀이', domain: 'self', minutes: 5, stuff: '찍찍이 신발', twins: '현관에서 나란히 앉아 각자 신어 보기' },
];

/** 주 번호 */
export function weekIndex(now: Date): number {
  const start = new Date(2024, 0, 1).getTime();
  return Math.floor((now.getTime() - start) / (7 * 86400000));
}

/** 아이별 이번 주 놀이: "연습 중"이 가장 많은 영역 우선, 없으면 주마다 돌아가며. 두 아이가 겹치지 않게. */
export function pickPlays(practicing: DomainId[][], now: Date): Play[] {
  const w = weekIndex(now);
  const used = new Set<string>();
  return practicing.map((doms, i) => {
    const counts = new Map<DomainId, number>();
    doms.forEach((d) => counts.set(d, (counts.get(d) ?? 0) + 1));
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const pool = top ? PLAYS.filter((p) => p.domain === top) : PLAYS;
    let k = (w + i * 5) % pool.length;
    for (let n = 0; n < pool.length && used.has(pool[k].id); n++) k = (k + 1) % pool.length;
    used.add(pool[k].id);
    return pool[k];
  });
}
