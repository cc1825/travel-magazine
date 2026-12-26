# Voyage · 여행 매거진

가족 여행 사진을 올리면 **촬영 날짜와 GPS 위치를 읽어, 책처럼 넘기는 여행 매거진**으로 엮어주는 정적 웹앱입니다.
서버도 유료 API도 없이 브라우저 안에서만 동작합니다. (IndexedDB 저장 · GitHub Pages 무료 호스팅)

- 라이브: https://cc1825.github.io/travel-magazine/

## 사용법

1. 처음 열면 **샘플 여행**(2026 Winter · Shanghai & Hangzhou)이 완성된 매거진으로 열립니다.
2. **사진 담기 — 두 가지 방법**
   - **`사진`(또는 표지의 `＋ 내 여행 만들기`)** → **사진 추가** 모달:
     - **`🖼️ 구글 포토 공유 링크`**: 구글 포토에서 공유한 앨범 링크(`https://photos.app.goo.gl/…` 또는 `https://photos.google.com/share/…`)를 붙여넣고 **`앨범 불러오기`**.
       - 구글 포토는 CORS가 막혀 있어 저장소의 무료 **Cloudflare Worker**(`workers/google-photos-proxy.js`) 하나를 1분 붙여넣기로 배포해 주소를 모달의 `⚙ Cloudflare Worker 주소`에 한 번 저장해 두면 됩니다 → [`workers/README.md`](workers/README.md). (Worker 주소는 공개 저장소·코드에 넣지 않고 그 브라우저의 localStorage에만 저장)
       - Worker는 `GET /album?url=…`(title·count·images·nextToken), `GET /album?cursor=…`(300장씩 이어 받기), `GET /thumb?url=…&w=400`(썸네일 + CORS)을 제공합니다.
       - 사진은 IndexedDB에 바이너리 없이 **메타·URL만** 저장합니다(화면 `=w1600`, 카드 썸네일 `=w400`). 3333장처럼 큰 앨범은 날짜·시간대 균형으로 최대 480장을 담습니다(미리 거르는 게 아니라 가져올 수 있는 만큼 고르게 — 담은 사진은 전부 보관).
     - **`📷 기기에서 사진 파일 선택`**: 사진·`.zip` 파일 모두 허용. EXIF 촬영 일시로 날짜별 챕터를 나누고 GPS로 동선 지도를 그립니다.
       - **(v10)** 사진을 **한 장씩 순차 처리 → 긴 변 1200px JPEG → 즉시 IndexedDB 저장 → 원본 File·Blob·캔버스 즉시 해제 → 파일당 15초 제한**. 200장을 골라도 메모리에 쌓이지 않고, 한 장이 멈춰도 그 장만 건너뜁니다(`N장은 읽지 못했어요`).
   - **구글 포토 자동 백업(OAuth 업로드)은 없습니다.**
3. **사진 관리 시트** — 사진을 담으면 바로 열립니다. 목차(CONTENTS)의 **`사진 관리 · N장 →`** 또는 여행 목록(`‹ 목록`)의 **`사진 관리 · 빼기·표지 고르기`**로 다시 엽니다.
   - **(v10)** 앱 자체의 1단계 자동 선별(dHash·선명도·노출·스크린샷·정원 초과·중복 그룹)은 **전부 없앴습니다**. 불러온 사진은 미리 버리지 않고 **전부 포함**으로 보관합니다.
   - **`✨ AI로 저널 정리하기`** (Gemini API 키: `AIza…` 또는 `AQ.…`, 이 브라우저의 localStorage에만 저장):
     - 사진 **전체**를 시간순으로 정렬해 **40장 단위 배치**로 나눠 Gemini에 보냅니다(배치 사이 짧은 텀 · 429/503이면 잠시 뒤 재시도 후 예비 모델 폴백).
     - AI가 하는 선별은 **딱 하나 — 중복·연속촬영 컷만 제외**. 흔들림·어두움·과노출·스크린샷은 제외하지 않습니다. 장수를 억지로 줄이지 않고, 마음에 안 드는 컷은 사용자가 `빼기`로 뺍니다.
     - AI가 돌려주는 것: `duplicates`(제외할 중복/연속촬영 ID만 — 없으면 `[]`), `cover`(표지 ID 1개), `title`·`subtitle`(여행 전체), `dayTitles`(날짜별 짧은 제목), `dayNotes`(날짜별 2~3문장 에디터스 노트), `captions`(남긴 모든 사진의 짧은 한국어 캡션).
     - 응답 키/형식이 `ID:` 접두사·대소문자·배열/객체로 달라도 유연하게 매칭하고, 캡션·날짜 노트가 빠진 배치/ID만 **보조 호출 1회**로 다시 요청합니다. 그래도 비어 있으면 성공이라고 말하지 않고 경고(`캡션 N장이 비어 있어요`)를 보여 줍니다.
     - **체크포인트 이어하기**: 배치(40장)가 끝날 때마다 진행 상태(`trip.aiJob = { doneBatches, totalBatches, acc… }`)를 IndexedDB에 즉시 저장합니다. 중간에 앱이 닫히거나 끊겨도 다시 열면 사진 관리 시트 버튼이 **`▶ 이어서 완료하기 (k/12 배치부터)`**로 바뀌어 멈춘 배치부터 재개합니다(처음부터 다시 돌리지 않음).
   - 있는 사진은 `포함됨 N장` / `제외됨 M장` 탭에서 카드로 보고, **`빼기` / `살리기` / `표지 지정`**만 합니다. 직접 뺀 사진(`내가 뺌`)과 AI가 뺀 중복(`AI 중복`)은 다음 AI 실행에서도 구분해 존중합니다.
4. **매거진 보기**
   - 왼쪽 위 **`‹ 목록`** 버튼으로 여행 목록(전환·삭제, 샘플 보기, JSON 내보내기·불러오기)을 엽니다. (로고를 눌러도 열립니다)
   - 표지 제목·부제·기간·도시, 날짜별 제목·에디터스 노트, 사진 캡션·장소는 **바로 탭해서 수정**합니다.
   - 사진을 탭하면 편집 시트가 열려 장소·캡션·날짜 변경, 순서 바꾸기, 그날의 대표 사진·표지 지정, 사진 빼기가 됩니다. GPS가 없는 사진(구글 포토)은 **지도 핀(위도, 경도)** 입력칸이 생깁니다.
   - `PDF / 인쇄`는 A4 매거진 전용 인쇄 스타일로 표지·목차·Day별 페이지를 출력합니다.

### 화면 구성

| 화면 | 모바일 (390px) | 태블릿/데스크톱 (≥900px) |
| --- | --- | --- |
| 표지 | 풀블리드 표지 1쪽 | 풀블리드 스프레드 |
| 목차 · 동선 지도 | 목차 + 지도 세로 배치 | 왼쪽 목차 / 오른쪽 지도 2쪽 펼침 |
| Day 챕터 | 오프너 1쪽 → 사진 1쪽 (스와이프) | 왼쪽 오프너 / 오른쪽 에디토리얼 노트·사진 콜라주 |

- 사진이 많으면 하루가 여러 스프레드로 이어집니다. (1장 히어로 + 최대 4장 콜라주, 나머지는 CONTINUED)
- 지도는 Leaflet + OpenStreetMap. 가까운 마커는 묶음으로 표시되고, 누르면 확대되어 번호 마커(1, 2, 3…)가 나옵니다. 번호를 누르면 그 사진이 있는 페이지로 이동합니다.
- 키보드 `←` `→`, 하단 점 점프 바, 모바일 좌우 스와이프로 페이지를 넘깁니다. 페이지가 많아 점들이 바보다 길어지면 하단 바 안에서 가로로 밀리고 현재 점이 가운데로 옵니다.

## 저장소 구조 (v10)

```
index.html                 앱 셸 (상단 바 · 시트)
styles.css                 화면 스타일 + @media print (A4 매거진)
js/db.js                   IndexedDB(trips·photos) + 공통 유틸
js/upload.js               사진 가져오기 — 기기 파일(EXIF·리사이즈·ZIP·순차 저장) · 구글 포토 Worker 앨범
js/ai.js                   Gemini 호출 · 프롬프트 · 응답 정규화 · 40장 배치 저널 정리 · 체크포인트 이어하기
js/app.js                  매거진 화면·편집·지도·사진 관리 시트·인쇄·이벤트
sw.js                      오프라인 앱 셸 캐시 (voyage-shell-v10)
workers/                   Google 포토 앨범 프록시 — google-photos-proxy.js + 1분 배포 README.md
manifest.webmanifest       PWA 매니페스트
icons/                     icon.svg · icon-32/180/192/512.png (샘플 여행 표지 사진 아이콘)
vendor/                    leaflet.js · leaflet.css · exifr.full.umd.js · jszip.min.js (로컬 번들)
assets/fonts/              Cormorant Garamond(latin) · Gowun Batang(한글 세리프) · 한자 전용 로컬 스택 — self-hosted
assets/sample/             샘플 여행 사진 8장 (WebP)
```

### v10에서 정리한 것

- 옛 단일 `app.js`(3,649줄)를 `js/` 4개 모듈로 나눴습니다.
- **삭제한 레거시**: 1단계 자체 선별 전부(`analyzeCanvas`의 dHash·4×4 컬러 시그니처·라플라시안 선명도·노출·스크린샷 판정, `photoScore`, `buildDupGroups`, `anPairDup`, `hammingHex`, `pickBalanced`, `applyCuration`, `curationSummary`), 목표 장수(15/24/36/전체/직접)·`quota`·`aiLock`/`manualLock` 이중 잠금, 같은 구도 비교·교체 패널, 빈 캡션 채우기 버튼, 구버전 기간/지역/키워드 필터, GitHub 사진함·단축어 안내.
- 예전(v9 이하) 여행을 열면 옛 `cur`·`lock`·`an`·`trip.curation` 값을 `removed`/`manual`로 한 번 옮기고 지웁니다(에러 없이 자동 호환).

## 사진·글꼴·지도 출처

- 샘플 여행 사진은 이 프로토타입용으로 생성한 이미지입니다.
- 앱 아이콘(`icons/icon-32/180/192/512.png` · `icon.svg`)은 샘플 여행 표지(`assets/sample/cover.webp`, 서호 노을)를 정사각형 중앙 크롭해 만들었습니다(v9 그대로).
- 지도 타일 © OpenStreetMap contributors, 지도 라이브러리 Leaflet (BSD-2-Clause).
- EXIF 파싱 exifr (MIT), ZIP 해제 JSZip (MIT).
- 글꼴: Cormorant Garamond, Gowun Batang (SIL Open Font License 1.1). 한자(Hanzi/Hanja)는 기기에 있는 CJK 글꼴을 `unicode-range`로만 골라 씁니다.
- Gemini API는 사용자가 자기 키를 넣었을 때만 호출하고, 키는 이 브라우저의 localStorage에만 저장합니다.
- 이 앱(`cc1825/travel-magazine`)은 공개 저장소입니다. 이 저장소에는 앨범 링크·사진 주소·토큰·Worker 주소를 넣지 않습니다(앨범 링크와 Worker 주소는 사용자의 브라우저 localStorage에만 저장).
- 구글 포토 앨범 프록시 Worker(`workers/google-photos-proxy.js`)는 아무것도 저장하지 않으며, 공개 앨범의 목록과 썸네일만 요청마다 구글에 전달합니다.
