# 생애계 (Life Plan)

가족의 주택 구매, 육아, 소득 변화, 차량 구매 및 은퇴 계획을 비교하는 정적 웹 재무 시뮬레이터입니다.

- Next.js App Router와 TypeScript 사용 · 정적 사이트 생성(SSG)
- 두 시나리오 비교, 월 단위 시뮬레이션, 현재 가치 및 미래 금액 비교
- 브라우저 localStorage, JSON 백업/복원, CSV 결과 다운로드
- 기본값은 가상의 예시 가구이며 실제 재무 정보가 아닙니다.

## 실행 및 검증

Node.js 22와 npm을 사용합니다.

```sh
npm ci
npm run dev
```

개발 서버에서 [생애계](http://localhost:3000/saengae-plan/)를 엽니다.

```sh
npm run typecheck
npm test
npm run build
```

## GitHub Pages 배포

[생애계 바로가기](https://kyhsa93.github.io/saengae-plan/)

`main` 브랜치에 푸시하면 GitHub Actions가 타입 검사와 계산 테스트를 실행하고 정적 빌드 결과인 `out/`만 Pages에 배포합니다. Pages의 배포 소스는 GitHub Actions입니다.
저장소 이름을 변경할 때는 `next.config.ts`의 `basePath`도 맞춰야 합니다.

`app/page.tsx`는 빌드 시 화면을 생성합니다. `app/runtime.tsx`에서 브라우저가 준비되면 `app/simulator.ts`의 입력과 차트 동작을 연결합니다. 계산은 `app/model.ts`가 담당하며 개인 데이터는 브라우저에서만 처리됩니다.

## 계산 기준과 유의사항
입력 금액은 현재 기준 만원 및 세후 소득입니다.
현재 임대 거주를 가정하며 금융자산과 보증금, 주택가치, 주택대출을 반영합니다.
음수 금융자산은 누적 자금 부족이며 추가 대출 가능성을 의미하지 않습니다.
실제 대출 한도, 세금, 기존 보유 주택 및 다른 대출은 별도로 계산하지 않습니다.
브라우저 로컬 저장소는 같은 도메인 내 페이지 간 공유될 수 있으므로 공용 기기에서는 초기화하고 식별 정보를 입력하지 마세요.
