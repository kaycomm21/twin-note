// 발달 6영역 관찰 항목.
// 영역 틀은 영유아검진(K-DST)의 6영역을 따르되, 문항은 K-DST 원문이 아닌 앱 자체 작성 문구다.
// 일상에서 관찰할 수 있는 모습을 "요즘 해 볼 수 있는 것들"로 적었다 — 검사·진단용이 아니다.
import type { DomainId } from '../types';

export const DOMAINS: { id: DomainId; label: string }[] = [
  { id: 'gross', label: '대근육' },
  { id: 'fine', label: '소근육' },
  { id: 'lang', label: '언어' },
  { id: 'cog', label: '인지' },
  { id: 'social', label: '사회성' },
  { id: 'self', label: '자조' },
];

export interface Band {
  id: string;
  label: string;
  from: number; // 개월 (이상)
  to: number; // 개월 (미만)
  items: Record<DomainId, { id: string; text: string }[]>;
}

export const BANDS: Band[] = [
  {
    id: 'b24',
    label: '24~29개월',
    from: 24,
    to: 30,
    items: {
      gross: [
        { id: 'g24a', text: '난간을 잡고 계단을 올라가요' },
        { id: 'g24b', text: '공을 발로 차서 앞으로 보내요' },
        { id: 'g24c', text: '제자리에서 몸을 낮췄다가 뛰어올라 보려 해요' },
      ],
      fine: [
        { id: 'f24a', text: '블록을 여러 개 위로 쌓아요' },
        { id: 'f24b', text: '크레용으로 선을 죽죽 그어요' },
        { id: 'f24c', text: '책장을 한 장씩 넘겨 보려 해요' },
      ],
      lang: [
        { id: 'l24a', text: '두 단어를 이어서 말해요 (예: “물 줘”)' },
        { id: 'l24b', text: '집에 있는 물건 이름을 여러 개 말해요' },
        { id: 'l24c', text: '“신발 가져와” 같은 간단한 부탁을 알아들어요' },
      ],
      cog: [
        { id: 'c24a', text: '모양 끼우기 장난감에 맞는 구멍을 찾아요' },
        { id: 'c24b', text: '인형에게 밥 먹이는 흉내를 내요' },
        { id: 'c24c', text: '숨긴 장난감을 찾아내요' },
      ],
      social: [
        { id: 's24a', text: '다른 아이 옆에서 비슷한 놀이를 해요' },
        { id: 's24b', text: '어른이 하는 집안일을 따라 하려 해요' },
        { id: 's24c', text: '좋아하는 사람에게 안기거나 다가가 표현해요' },
      ],
      self: [
        { id: 'a24a', text: '숟가락으로 흘리면서도 혼자 떠먹어요' },
        { id: 'a24b', text: '컵을 두 손으로 잡고 마셔요' },
        { id: 'a24c', text: '양말이나 모자를 스스로 벗어요' },
      ],
    },
  },
  {
    id: 'b30',
    label: '30~35개월',
    from: 30,
    to: 36,
    items: {
      gross: [
        { id: 'g30a', text: '두 발을 모아 제자리에서 뛰어요' },
        { id: 'g30b', text: '세발자전거 페달에 발을 올려 보려 해요' },
        { id: 'g30c', text: '공을 머리 위로 들어 앞으로 던져요' },
      ],
      fine: [
        { id: 'f30a', text: '동그라미 비슷한 모양을 따라 그려요' },
        { id: 'f30b', text: '뚜껑을 돌려서 열거나 닫아요' },
        { id: 'f30c', text: '큰 구슬이나 단추를 끈에 꿰어 보려 해요' },
      ],
      lang: [
        { id: 'l30a', text: '이름을 물으면 자기 이름을 말해요' },
        { id: 'l30b', text: '그림책을 보며 물건 이름을 말해요' },
        { id: 'l30c', text: '두 단계 부탁을 따라 해요 (예: 컵 가져와서 식탁에 놓기)' },
        { id: 'l30d', text: '“왜?” “이거 뭐야?” 하고 물어요' },
      ],
      cog: [
        { id: 'c30a', text: '크다·작다를 구분해서 골라요' },
        { id: 'c30b', text: '같은 색끼리 모아 보려 해요' },
        { id: 'c30c', text: '간단한 퍼즐 몇 조각을 맞춰요' },
      ],
      social: [
        { id: 's30a', text: '역할 놀이를 해요 (예: 엄마·아빠 놀이)' },
        { id: 's30b', text: '“내 거”, “네 거”를 구분해 말해요' },
        { id: 's30c', text: '친구나 형제와 차례를 잠깐 기다려 봐요' },
      ],
      self: [
        { id: 'a30a', text: '바지를 스스로 내리거나 올려 보려 해요' },
        { id: 'a30b', text: '도와주면 손을 씻고 수건으로 닦아요' },
        { id: 'a30c', text: '화장실에 가고 싶다고 말이나 몸짓으로 알려요' },
      ],
    },
  },
  {
    id: 'b36',
    label: '36~47개월',
    from: 36,
    to: 48,
    items: {
      gross: [
        { id: 'g36a', text: '계단을 한 발씩 번갈아 올라가요' },
        { id: 'g36b', text: '한 발로 잠깐 서 있어요' },
        { id: 'g36c', text: '세발자전거를 페달로 앞으로 가요' },
      ],
      fine: [
        { id: 'f36a', text: '유아용 가위로 종이를 잘라 보려 해요' },
        { id: 'f36b', text: '십자(+) 모양을 따라 그려요' },
        { id: 'f36c', text: '큰 단추를 끼우거나 풀어요' },
      ],
      lang: [
        { id: 'l36a', text: '세 단어 이상으로 문장을 말해요' },
        { id: 'l36b', text: '오늘 있었던 일을 짧게 이야기해요' },
        { id: 'l36c', text: '가족이 아닌 사람도 말을 대부분 알아들어요' },
      ],
      cog: [
        { id: 'c36a', text: '물건을 셋까지 세어요' },
        { id: 'c36b', text: '색 이름을 몇 가지 말해요' },
        { id: 'c36c', text: '“먼저 ~하고 나서 ~” 순서를 이해해요' },
      ],
      social: [
        { id: 's36a', text: '친구와 함께 같은 놀이를 해요' },
        { id: 's36b', text: '다른 사람이 울면 걱정하는 표정을 지어요' },
        { id: 's36c', text: '간단한 놀이 규칙을 따라 해요' },
      ],
      self: [
        { id: 'a36a', text: '혼자 옷을 입어 보려 해요 (앞뒤는 틀려도 괜찮아요)' },
        { id: 'a36b', text: '낮 동안 화장실을 대부분 스스로 가요' },
        { id: 'a36c', text: '포크나 숟가락으로 혼자 식사를 마쳐요' },
      ],
    },
  },
];

export function bandFor(months: number): Band {
  return BANDS.find((b) => months >= b.from && months < b.to) ?? (months < BANDS[0].from ? BANDS[0] : BANDS[BANDS.length - 1]);
}

export const STATUS_LABEL = { done: '해냄', practicing: '연습 중', not_yet: '아직' } as const;

export const milestoneDocId = (childId: string, itemId: string) => `${childId}_${itemId}`;
