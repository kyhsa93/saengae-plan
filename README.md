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
npm run test:seo
```

## GitHub Pages 배포

[생애계 바로가기](https://kyhsa93.github.io/saengae-plan/)

`main` 브랜치에 푸시하면 GitHub Actions가 타입 검사와 계산 테스트를 실행하고 정적 빌드 결과인 `out/`만 Pages에 배포합니다. Pages의 배포 소스는 GitHub Actions입니다.
저장소 이름을 변경할 때는 `app/seo.ts`의 `basePath`도 맞춰야 합니다.

## 검색 및 공유

홈과 [비교 가이드](https://kyhsa93.github.io/saengae-plan/guide/)의 주소와 메타데이터는 `app/seo.ts`에서 관리합니다. [사이트맵](https://kyhsa93.github.io/saengae-plan/sitemap.xml)은 빌드할 때 생성합니다. 공유 이미지는 `public/share.png`입니다.

빌드 직후 `npm run test:seo`로 정적 산출물을, 배포 후 `npm run test:seo -- --live`로 공개 사이트를 검사할 수 있습니다.

## 화면 구성

Next.js가 기본 예시를 정적 HTML로 생성합니다. 페이지가 열리면 React가 이 브라우저에 저장된 계획을 불러옵니다. 기존 `saengae-plan-v1` 저장 키와 JSON 파일 형식을 유지합니다.

| 파일 | 역할 |
| --- | --- |
| `app/Simulator.tsx` | 예시와 내 계획 상태, 로컬 저장, 선택 나이 |
| `app/Theme.tsx` | Mantine 테마와 공통 색상 |
| `app/Wizard.tsx`, `app/Settings.tsx` | 처음 시작하기, 공통 입력란, 계획별 설정과 파일 복원 |
| `app/Results.tsx`, `app/Chart.tsx`, `app/Annual.tsx` | 결과 요약, 캔버스 차트, 연도별 비교표와 CSV 다운로드 |
| `app/model.ts` | 월별 재무 계산과 입력값 정규화 |

## 계산 기준과 유의사항
입력 금액은 현재 기준 만원 및 세후 소득입니다.
현재 임대 거주를 가정하며 금융자산과 보증금, 주택가치, 주택대출을 반영합니다.
음수 금융자산은 누적 자금 부족이며 추가 대출 가능성을 의미하지 않습니다.
실제 대출 한도, 세금, 기존 보유 주택 및 다른 대출은 별도로 계산하지 않습니다.
브라우저 로컬 저장소는 같은 도메인 내 페이지 간 공유될 수 있으므로 공용 기기에서는 초기화하고 식별 정보를 입력하지 마세요.

## 앱 설치 및 오프라인 사용

인터넷에 연결한 상태에서 홈의 **앱 설치**를 누릅니다. iPhone과 iPad에서는 Safari의 공유 메뉴에서 **홈 화면에 추가**를 선택합니다. 첫 방문에 서비스 워커가 준비되면 홈과 비교 가이드를 오프라인으로 사용할 수 있습니다. 브라우저와 설치 앱의 저장 공간이 다를 수 있으므로 기기나 앱을 옮길 때는 JSON 파일로 계획을 백업하세요.

`npm run build`의 후속 단계에서 `scripts/build-worker.ts`가 정적 파일의 목록과 해시를 계산해 `out/sw.js`를 생성합니다. 서비스 워커는 배포 경로 아래의 지정된 정적 파일만 저장합니다. 새 버전의 다운로드가 끝나면 **지금 적용**으로 다시 열거나 **나중에**로 미룰 수 있습니다.

`npm run test:pwa`는 빌드 후 설치된 Google Chrome을 임시 프로필로 실행해 네트워크 차단, 가이드 이동, 저장값 복원 및 업데이트를 확인합니다. 개발 서버에서는 서비스 워커를 등록하지 않습니다.
