# 쌍둥이 성장노트 (Twin Growth Note)

쌍둥이 육아 기록·성장·발달 노트 PWA. **가족 전용** — 기록은 로그인한 가족 계정만 볼 수 있습니다.

- 3초 기록 (잠·식사·배변·약/증상·기분·특별한 순간, "둘 다" 토글, 음성 입력, 오프라인 저장)
- 성장 차트: 2017 소아청소년 성장도표 기준 백분위·Z점수 (3세 미만은 이 도표가 채택한 WHO Child Growth Standards LMS)
- 발달 6영역 관찰 체크 (앱 자체 작성 문구 · 검사 문항 아님)
- 영유아검진·구강검진 예상 기간, 접종 기록, Google 캘린더 추가
- 부부 공유 (초대 링크), 다크모드, 홈 화면 설치

> ⚠️ 기록·참고용 앱입니다. 진단 도구가 아니며, 아이 건강이 걱정되면 소아청소년과·영유아검진에서 상담하세요.

## 구조
- 프론트: Vite + React + TypeScript + vite-plugin-pwa
- 데이터: Firebase Authentication + Cloud Firestore (오프라인 캐시)
- 배포: GitHub Actions → GitHub Pages (`.github/workflows/pages.yml`)
- Firebase 설정값은 저장소 Settings › Secrets 에만 둡니다 (코드에 없음). 아이 이름·생일 등 데이터는 저장소에 없습니다.

## 개발
```bash
npm install
npm test          # 단위 테스트
npm run dev       # 미리보기 (Firebase 설정이 없으면 '이 기기에만 저장' 모드)
```
보안 규칙: `firestore.rules` (가족 구성원만 읽기·쓰기). 테스트: `npm run test:rules` (Java 필요).

## 데이터 출처
- WHO Child Growth Standards (2006) LMS tables — https://www.who.int/tools/child-growth-standards
- 2017 소아청소년 성장도표 (질병관리청·대한소아청소년과학회) — https://knhanes.kdca.go.kr/knhanes/grtcht/main.do
