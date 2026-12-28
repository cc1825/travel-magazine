# Voyage · 여행 매거진

가족 여행 사진을 올리면 **촬영 날짜와 GPS 위치를 읽어, 책처럼 넘기는 여행 매거진**으로 엮어주는 정적 웹앱입니다.
서버도 유료 API도 없이 브라우저 안에서만 동작합니다. (IndexedDB 저장 · GitHub Pages 무료 호스팅)

- 라이브: https://cc1825.github.io/travel-magazine/
- 저장소: `cc1825/travel-magazine` — `main`과 `gh-pages`가 같은 커밋이고, GitHub Pages가 `gh-pages`에서 서빙합니다.

## 사용법

### 1. 여행 시작 · 사진 담기
- 처음 열면 **샘플 여행**(2026 Winter · Shanghai & Hangzhou)이 완성된 매거진으로 열립니다.
- **새 여행**: 왼쪽 위 `✦ Voyage Journal` → **`내 여행들`** 시트 → **`새 여행 시작`**(또는 표지의 `＋ 내 여행 만들기`).
- **지금 여행에 더하기**: 상단 **`사진 관리`** → **`＋ 사진 추가`**, 또는 FIN 페이지의 **`＋ 사진 추가`**.
- 사진 추가 모달의 두 가지 방법:
  - **폰에서 불러오기** — 사진·`.zip`을 고르면 **한 장씩** EXIF(촬영 시각·GPS)를 읽어 긴 변 1200px JPEG로 줄이고 바로 저장합니다(한 장이 실패해도 나머지는 계속, 파일당 15초 제한). 같은 여행에 이미 있는 사진은 지문(파일명+크기, 촬영 시각+크기)이 같으면 자동으로 건너뜁니다.
  - **구글 포토 링크** — 공유 앨범 링크(`https://photos.app.goo.gl/…` 또는 `https://photos.google.com/share/…`)를 붙여넣고 **불러오기**. CORS를 피하려고 저장소의 무료 **Cloudflare Worker**(`workers/google-photos-proxy.js`)를 1분 붙여넣기로 배포해 주소를 모달의 `⚙ Cloudflare Worker 주소`에 한 번 저장해 둡니다 → [`workers/README.md`](workers/README.md). Worker 주소는 코드·저장소에 넣지 않고 그 브라우저의 localStorage에만 저장합니다. 큰 앨범(예: 3,333장)은 날짜·시간대 균형으로 최대 480장만 담고, 사진은 메타·URL만 저장합니다.
- 구글 포토에서 온 사진에는 GPS가 없어 장소 이름이 비어 있습니다 — 사진 편집 시트의 지도에서 핀을 꽂거나 장소를 직접 적습니다.

### 2. AI로 정리 (`✨ AI로 정리`)
`사진 관리` 시트 상단에 **`✨ AI로 정리`** 버튼과 항목 체크박스 5개가 있습니다 — **기본 모두 켜짐**:
`중복 제외` · `캡션` · `제목·글` · `장소 다듬기` · `하이라이트`

- **`중복 제외` 켜짐**: 빼기(`manual:'out'`)·살리기(`manual:'keep'`)까지 포함한 **모든 사진을 처음부터 다시 분류**합니다 — 연속촬영·거의 같은 컷을 Gemini가 골라 `p.removed='ai'` · `p.dupOf`로 표시합니다. 한 배치가 통째로(또는 85%↑) 중복으로 오면 과잉 응답으로 보고 무시합니다(`absurdDupCount`).
- **`중복 제외` 꺼짐**: 포함/제외 상태(`removed`·`manual`·`dupOf`)를 그대로 두고 이미 포함된 사진만 보냅니다.
- 끈 항목은 프롬프트에서도 빠지고 결과도 반영하지 않습니다.
- **보호 규칙**: 직접 고친 캡션(`captionEdited`)·장소(`placeEdited`)·표지 장소(`cityEdited`)·소개글(`introEdited`), 이미 채워진 제목·부제·날짜 제목·노트는 절대 덮지 않습니다. 장소 다듬기는 GPS 사진의 자동 역지오코딩 이름을 더 구체적인 스팟 이름으로 바꿉니다.
- 40장씩 배치로 호출하고 배치마다 체크포인트(`trip.aiJob` · `opts` 포함)를 저장합니다. 중간에 끊기면 **`▶ 이어서 완료하기`**가 배치 다음부터, 그때 고른 항목 그대로 이어서 끝냅니다.
- 하이라이트(단독 1장 풀샷)·2~4장 묶음 추천은 `trip.days[di].layoutPlan`에 저장되고, 실제 페이지 배치는 `js/layout.js`가 합니다.
- **Gemini 키**: 시트의 `🔑 Gemini 키 입력`에 `AIza…` 또는 `AQ.…` 키를 넣으면 이 기기의 localStorage(`voyage.gemini.v1`)에만 저장됩니다. 기본 모델 `gemini-3.5-flash-lite`, 429·503·네트워크 오류는 재시도 후 예비 모델로 폴백합니다.

### 3. 사진 관리 · 편집
- **사진 관리 시트**: `포함됨 / 제외됨` 탭, 카드별 `빼기 · 살리기 · 표지 지정`, AI 중복 카드는 **비교 시트**(`#dupSheet`)로 채택 사진과 나란히 놓고 교체하거나 둘 다 살릴 수 있습니다. 하단 `PDF` 버튼으로 PDF를 만듭니다.
- **사진 편집 시트**(사진을 탭): 장소·캡션·날짜 편집, 순서 이동(← 앞으로 / 뒤로 →), `이 날의 대표 사진`, `같은 곳 N장 적용`(GPS가 있으면 50m 안, 없으면 같은 장소 이름끼리 일괄 변경), 그리고 **지도에서 위치·장소 편집**(앱 안 Leaflet 지도 — 검색·탭·핀 드래그, 핀 자리 이름 자동 조회, 직접 적은 이름은 지키고 `FOUND HERE`로 원탭 적용, 같은 날 GPS 없는 사진에도 적용).
- **GPS → 장소 이름**: OpenStreetMap Nominatim 무료 역지오코딩(`zoom=18`, 약 50m 격자 `0.0005°` 캐시 `voyage.geo.v2`, 요청 간격 ≥1.05초). 중국(`cn`)은 `English · 中文`, 그 밖은 `English · 한글`. 직접 적은·이미 채워진 장소는 덮지 않습니다.
- 사진을 빼서 포함 사진이 0장이 된 날짜는 목차·DAY 페이지·통계·PDF에서 자동으로 감춰집니다.

### 4. 매거진 보기 · 슬라이드쇼 · PDF
- **화면 구성**: 표지 → 목차(동선 지도) → 날짜별 `DAY` 오프너(제목 · EDITOR’S NOTE · 대표 사진) + 갤러리 페이지 → `FIN`.
- **레이아웃 엔진**(`js/layout.js`): 100% 시간순을 지키면서 1장 풀샷 · 2장(폴라로이드 / 위·아래 stack / 2단) · 3장 비대칭 3-cut(좌·우·상·하) · 4장(2×2 / 와이드 feat)을 비율에 맞춰 고르고, 같은 장수가 연속되지 않게 나눕니다. 하이라이트 사진은 자리가 되면 단독 풀샷(`★ PICK`), 안 되면 칸에 테두리 강조만 붙습니다.
- 글은 화면에서 바로 고칠 수 있습니다(제목·부제·기간·표지 장소·소개글·날짜 제목·노트·사진 캡션·장소).
- **슬라이드쇼**(상단 `▶ 슬라이드`): 전체 화면, 4초 자동 넘김(크로스페이드 + Ken Burns), 일시정지·이전/다음·스와이프·키보드(`←/→/Space/Esc`).
- **PDF 저장**(`js/pdf.js`): `window.print()` 없이 화면의 `01 / N ~ N / N` 페이지를 Canvas2D로 한 쪽씩 그려 세로형(390×844pt) PDF 파일을 직접 만듭니다. 모바일에서는 `navigator.share({ files: [file] })` 공유 시트, 그 외에는 자동 다운로드.

### 5. 여행 목록 · 내보내기 / 불러오기
- `내 여행들` 시트에서 여행 전환·삭제(두 번 탭 확인).
- **`보고 있는 여행 내보내기`**: 현재 여행과 사진(로컬 사진은 data URL)을 JSON 파일 하나로 저장합니다 — `dupOf` · `gp` · `captionEdited`/`placeEdited` · `layoutPlan` 등 편집 상태를 그대로 담습니다.
- **`여행 불러오기`**: 내보낸 JSON을 새 여행으로 복원합니다(사진·날짜·layoutPlan id를 새 id로 재매핑).

## 저장소 구조 (IndexedDB `voyage-travel-magazine` v2)
- `trips` — 여행 메타(제목·기간·도시·소개·날짜 목록·`layoutPlan`·`ai`·`aiJob` 등)
- `photos` — 사진 메타데이터만(JSON). 원본 바이트는 넣지 않습니다.
- `blobs` — 로컬 사진 원본 JPEG `{ id, blob }` **불변 저장소**(한 번 쓰고 다시 쓰지 않음 — iOS Safari에서 Blob 덮어쓰기로 objectURL이 깨지는 문제 방지)
- `localStorage` 키: `voyage.gemini.v1`(키·모델) · `voyage.gphotos.v1`(Worker 주소) · `voyage.geo.v2`(장소 캐시) · `voyage:lastTrip`

## 파일 구조
```
index.html            화면 뼈대(시트·모달·슬라이드쇼·PDF 모달)
styles.css            에디토리얼 스타일(mobile ≤899px / desktop)
sw.js                 오프라인 앱 셸 캐시 (CACHE = voyage-shell-v25)
js/db.js              IndexedDB 저장소 + 공통 유틸($, pad2, esc, 날짜, readLS…)
js/upload.js          사진 가져오기(파일·ZIP·EXIF·리사이즈) · 구글 포토 프록시 클라이언트 · GPS 역지오코딩 · V.photo 미디어 도우미
js/ai.js              Gemini 호출 · 프롬프트 · 응답 정규화 · 배치 병합/보조 재시도 · applyJob · 체크포인트
js/layout.js          매거진 레이아웃 엔진(순수 계산)
js/pdf.js             Canvas2D 세로형 PDF 직접 생성
js/app.js             화면 렌더 · 페이지 넘기기 · 인라인 편집 · 시트 · 지도 핀 · 여행 목록 · 슬라이드쇼
vendor/               Leaflet · exifr · JSZip · leaflet.css (로컬 번들)
workers/              Cloudflare Worker(구글 포토 프록시) + 배포 안내
assets/ icons/        샘플 사진 · 글꼴 · 앱 아이콘
```
스크립트 로드 순서: `vendor/*` → `db.js` → `upload.js` → `ai.js` → `layout.js` → `pdf.js` → `app.js`. 빌드 단계·npm 의존성 없이 순수 HTML/CSS/JS입니다.

## 배포
- `git push origin main` 후 같은 커밋을 `gh-pages`에 푸시하면 GitHub Pages가 자동 배포합니다.
- 앱 셸을 바꾸면 `sw.js`의 `CACHE` 이름을 올려야 기존 캐시가 교체됩니다(현재 `voyage-shell-v25`).

## 사진·글꼴·지도 출처
- 글꼴: Cormorant Garamond · Gowun Batang (OFL, `assets/fonts/`에 로컬 번들)
- 지도: OpenStreetMap 타일 · Nominatim (© OpenStreetMap contributors)
- 샘플 사진: `assets/sample/`, 앱 아이콘: `icons/`
