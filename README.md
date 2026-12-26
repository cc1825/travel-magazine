# Voyage · 여행 매거진

가족 여행 사진을 올리면 **촬영 날짜와 GPS 위치를 읽어, 책처럼 넘기는 여행 매거진**으로 엮어주는 정적 웹앱입니다.
서버도 유료 API도 없이 브라우저 안에서만 동작합니다. (IndexedDB 저장 · GitHub Pages 무료 호스팅)

- 라이브: https://cc1825.github.io/travel-magazine/

## 사용법

1. 처음 열면 **샘플 여행**(2026 Winter · Shanghai & Hangzhou)이 완성된 매거진으로 열립니다.
2. `＋ 사진 올리기`(또는 표지의 `＋ 내 여행 만들기`)를 누르면 **사진 가져오기** 모달이 열립니다.
   - **`🖼️ 구글 포토 앨범 링크` (v4 · 모달 맨 위)**: 구글 포토에서 공유한 앨범 링크(`https://photos.app.goo.gl/…` 또는 `https://photos.google.com/share/…`)를 붙여넣고 **`앨범 불러오기`**를 누르면 앨범 전체를 불러와 `createdTimestamp`로 날짜별 챕터를 자동으로 만듭니다.
     - 구글 포토 페이지와 사진 주소는 CORS가 막혀 있어서 브라우저만으로는 읽을 수 없습니다. 그래서 이 저장소의 무료 **Cloudflare Worker**(`workers/google-photos-proxy.js`) 하나를 1분 붙여넣기로 배포해 주소를 모달의 `⚙ Cloudflare Worker 주소`에 한 번 저장해 두면 됩니다 → [`workers/README.md`](workers/README.md).
     - Worker는 `GET /album?url=…`(=title·count·images·nextToken)과 `GET /album?cursor=…`(300장씩 이어 받기), `GET /thumb?url=…&w=400`(썸네일 + CORS 헤더)을 제공합니다. 앨범 링크는 `photos.app.goo.gl`·`photos.google.com`만, 썸네일은 `lh3.googleusercontent.com/pw/…`만 허용합니다.
     - 사진은 IndexedDB에 바이너리 없이 **메타·URL만** 저장합니다(화면 표시 `=w1600`, 선별 썸네일 `=w400`). 3333장처럼 큰 앨범은 날짜·시간대 균형으로 최대 480장을 골라 분석합니다.
     - 선별은 Worker `/thumb`을 거친 360px 썸네일로 dHash·선명도를 계산해 1단계 자동 선별이 그대로 동작합니다. 썸네일 프록시가 실패하면 오류 없이 **해상도 기준 안전 폴백**으로 선별합니다.
     - 구글 포토는 촬영 위치(GPS)를 함께 주지 않아서 사진 편집 시트에 **지도 핀(위도, 경도)** 입력칸이 생깁니다 — 구글 지도에서 장소를 길게 눌러 좌표를 붙여넣으면 동선 지도에 핀으로 찍힙니다. 장소는 캡션처럼 직접 적을 수 있습니다.
   - **`🐙 GitHub 사진함에서 가져오기` (v3)**: 비공개 저장소 `cc1825/travel-photos`(branch `main`, 경로 `trips/`)에 쌓인 여행 사진을 직결로 읽어옵니다. (v5에서 상단 바에 중복으로 있던 🐙 버튼을 빼고, 이 모달 버튼으로만 엽니다.)
     - **Fine-grained personal access token**을 하나 만들어 Repository access를 **`Only select repositories: cc1825/travel-photos`**, Permissions를 **`Contents: Read and write`** 로만 주고, 시트의 토큰 칸(`type=password`)에 붙여 넣으면 됩니다.
     - 토큰은 **이 브라우저의 localStorage에만** 저장되고(끝 4자리만 화면에 표시), 공개 저장소에는 절대 올라가지 않습니다. `토큰 지우기`(두 번 눌러 확인)로 언제든 삭제할 수 있습니다.
     - `연결 확인` → `GET /repos/{owner}/{repo}` 와 `trips/` 폴더 목록을 읽어 `trips/{여행폴더}/` 별 사진 장수를 보여 주고, **`이 여행 불러오기`** 한 번으로 비공개 이미지를 `Accept: application/vnd.github.raw+json` 으로 받아와 자동 분석·선별합니다. `trips/` 바로 아래의 루트 사진도 `(루트 사진)`으로 함께 인식합니다.
     - 보조 버튼 **`⬆ 현재 여행을 GitHub 사진함에 백업`** 으로 보고 있는 매거진의 채택 사진을 `trips/trip-YYYYMMDD/` 에 올릴 수 있습니다.
   - **`📱 아이폰 단축어 세팅 (드래그·압축 0번)`**: 사진을 고르지 않고 날짜만 묻는 단축어 하나로 300장을 GitHub 사진함에 모으는 단계별 카드. 토큰 생성 링크와 함께 단축어 액션 순서(`날짜 묻기` → `사진 찾기` → `각 항목에 대해 반복`: 크기 1600px · JPEG(메타데이터 유지) · Base64(줄바꿈 없음) · `URL 콘텐츠 가져오기` PUT)와 **URL · 헤더 · 본문 JSON 원터치 복사 버튼**이 들어 있습니다.
     - URL: `https://api.github.com/repos/cc1825/travel-photos/contents/trips/[여행폴더명]/[파일명].jpg`
     - 헤더: `Authorization: Bearer [내_토큰]`, `Accept: application/vnd.github+json`
     - 본문: `{"message":"add photo","content":"[Base64]"}`
   - **`사진첩에서 한꺼번에 고르기`**: 아이폰 사진첩 검색창에 날짜(`2026년 12월`)·장소(`홍콩`, `디즈니`)를 검색 → 여러 장 손가락으로 드래그 선택 → 100~300장을 그대로 올려도 됩니다.
     - EXIF의 촬영 일시(`DateTimeOriginal`)로 날짜별 챕터를 자동으로 나누고, GPS 위도·경도를 읽어 동선 지도에 번호 마커와 경로를 그립니다.
     - EXIF가 없는 사진은 파일 수정일(없으면 현재 날짜)로 안전하게 묶습니다.
     - 사진은 브라우저에서 긴 변 1200px JPEG로 줄여 IndexedDB에 저장하므로 새로고침해도 유지됩니다.
   - **`파일 / ZIP으로 올리기`**: `.zip`(단축어 `아카이브 생성` 등)을 그대로 골라도 자동으로 풀려 같은 흐름으로 들어갑니다.
3. **1단계 자동 선별(무료·브라우저 안)**: 사진을 새로 불러오면 업로드하는 동안 사진마다 dHash(8×8)·선명도(라플라시안 분산)·노출·화면 비율을 계산하고, **선별 결과 시트를 자동으로 열어** `채택됨 N장` / `제외된 후보 M장`을 확인한 뒤 **`매거진 보기`**로 들어갑니다.
   - 같은 구도·비슷한 시각의 **중복 그룹**(예: 연사 3~5장)을 묶어 가장 선명한 대표 컷만 채택,
   - `흔들림`, `어두움/과노출`, `스크린샷 의심` 컷을 자동 제외하고,
   - **목표 장수**(`15장 · 24장 · 36장 · 전체`, 직접 입력)에 맞춰 날짜·시간대(오전/오후/저녁)·장소별로 균형 있게 고릅니다.
   - 상단 헤더의 `선별` 버튼은 없앴고(v3), 이미 만든 매거진을 다시 고르고 싶을 때는 **목차(CONTENTS) 페이지 아래의 `사진 관리 · N장 →`** 또는 **여행 목록 시트의 `사진 관리 · 선별 다시 고르기`**로 선별 결과 시트를 엽니다.
   - 시트의 **기간(시작일~종료일) · 지역(지도 범위 클러스터 / 도시·장소 키워드)** 필터로 여행 기간·지역 사진만 남길 수 있습니다.
4. **2단계 Gemini AI 편집장(선택)**: 선별 시트에서 Gemini API 키(`AIza…` 또는 `AQ.…` 형식, 이 기기의 localStorage에만 저장)를 넣고 `✨ AI 편집장으로 베스트 고르기`를 누르면
   - 1단계 후보(최대 45장)의 360px 썸네일과 촬영 시각·GPS를 Gemini에 보내 **표지 1장 · 베스트 N장 · 여행 제목/부제 · 날짜별 제목 · 사진별 한 줄 캡션**을 JSON으로 받아 자동 적용합니다. 적용 즉시 매거진을 다시 그리고 IndexedDB에 저장합니다.
   - 구글 포토 사진(lh3.googleusercontent.com)은 CORS 헤더가 없어 직통 `<img>`로는 캔버스가 오염되므로, **Worker `/thumb?url=…&w=360`**을 거친 썸네일만 Gemini에 보냅니다. 썸네일을 한 장도 못 읽으면 Gemini를 부르지 않고 `사진 썸네일을 읽지 못했어요 — Worker 주소가 올바른지 확인해 주세요`라고 안내합니다.
   - 기본 모델은 `gemini-3.5-flash-lite`, 과부하(503)·사용량(429)이면 잠시 뒤 다시 묻고 예비 Flash 모델(`gemini-3.8-flash`, `gemini-2.5-flash-lite`)로 폴백합니다. 모델 칸에 `models/` 접두사를 붙여도 정리해 저장합니다.
   - 키가 없거나 호출이 실패해도 안내 문구만 보여 주고 1단계 결과는 그대로 유지됩니다. (키를 넣지 않으면 외부 요청 없음)
5. 표지 제목·부제·기간·도시, 날짜별 제목·메모, 사진 캡션·장소는 **바로 탭해서 수정**합니다.
6. 사진을 탭하면 편집 시트가 열려 장소·캡션·날짜 변경, 순서 바꾸기, 그날의 대표 사진·표지 지정, 사진 빼기가 됩니다.
7. `PDF / 인쇄`는 A4 매거진 전용 인쇄 스타일로 표지·목차·Day별 페이지를 출력합니다.
8. 왼쪽 위 `Voyage Journal`을 누르면 여행 목록(전환·삭제), 샘플 보기, JSON 내보내기·불러오기가 있습니다.

### 화면 구성

| 화면 | 모바일 (390px) | 태블릿/데스크톱 (≥900px) |
| --- | --- | --- |
| 표지 | 풀블리드 표지 1쪽 | 풀블리드 스프레드 |
| 목차 · 동선 지도 | 목차 + 지도 세로 배치 | 왼쪽 목차 / 오른쪽 지도 2쪽 펼침 |
| Day 챕터 | 오프너 1쪽 → 사진 1쪽 (스와이프) | 왼쪽 오프너 / 오른쪽 에디토리얼 노트·사진 콜라주 |

- 사진이 많으면 하루가 여러 스프레드로 이어집니다. (1장 히어로 + 최대 4장 콜라주, 나머지는 CONTINUED)
- 지도는 Leaflet + OpenStreetMap. 가까운 마커는 묶음으로 표시되고, 누르면 확대되어 번호 마커(1, 2, 3…)가 나옵니다. 번호를 누르면 그 사진이 있는 페이지로 이동합니다.
- 키보드 `←` `→`, 하단 점 점프 바, 모바일 좌우 스와이프로 페이지를 넘깁니다.

## 저장소 구조

```
index.html                 앱 셸
styles.css                 화면 스타일 + @media print (A4 매거진)
app.js                     모든 기능 (vanilla JS: 분석·선별·AI 편집장·ZIP 해제·GitHub 사진함 포함)
sw.js                      오프라인 앱 셸 캐시 (voyage-shell-v5)
workers/                   Google 포토 앨범 프록시 — google-photos-proxy.js + 1분 배포 README.md
manifest.webmanifest       PWA 매니페스트
icons/                     icon.svg · icon-32/180/192/512.png
vendor/                    leaflet.js · leaflet.css · exifr.full.umd.js · jszip.min.js (로컬 번들)
assets/fonts/              Cormorant Garamond(latin) · Gowun Batang(한글 세리프) · 한자 전용 로컬 스택(Voyage Han Serif/Sans) — self-hosted
assets/sample/             샘플 여행 사진 8장 (WebP)
```

## 사진·글꼴·지도 출처

- 샘플 여행 사진은 이 프로토타입용으로 생성한 이미지입니다.
- 지도 타일 © OpenStreetMap contributors, 지도 라이브러리 Leaflet (BSD-2-Clause).
- EXIF 파싱 exifr (MIT), ZIP 해제 JSZip (MIT).
- 글꼴: Cormorant Garamond, Gowun Batang (SIL Open Font License 1.1). 한자(Hanzi/Hanja)는 기기에 있는 CJK 글꼴을 `unicode-range`로만 골라 씁니다(iPhone: Songti SC / PingFang SC).
- Gemini API와 GitHub API는 사용자가 자기 키/토큰을 넣었을 때만 호출합니다. 둘 다 이 브라우저의 localStorage에만 저장하며, GitHub 토큰은 화면에 끝 4자리만 표시하고 `토큰 지우기`로 언제든 삭제합니다. 토큰은 코드·저장소·URL에 넣지 않습니다.
- GitHub 사진함 기본 저장소는 비공개 `cc1825/travel-photos` 이며, 이 앱(`cc1825/travel-magazine`)은 공개 저장소입니다. 이 저장소에는 앨범 링크·사진 주소·토큰을 넣지 않습니다(앨범 링크와 Workers 주소는 사용자의 브라우저 localStorage에만 저장).
- 구글 포토 앨범 프록시 Worker(`workers/google-photos-proxy.js`)는 아무것도 저장하지 않으며, 공개 앨범의 목록과 썸네일만 요청마다 구글에 전달합니다.
