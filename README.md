# Voyage · 여행 매거진

가족 여행 사진을 올리면 **촬영 날짜와 GPS 위치를 읽어, 책처럼 넘기는 여행 매거진**으로 엮어주는 정적 웹앱입니다.
서버도 유료 API도 없이 브라우저 안에서만 동작합니다. (IndexedDB 저장 · GitHub Pages 무료 호스팅)

- 라이브: https://cc1825.github.io/travel-magazine/

## 사용법

1. 처음 열면 **샘플 여행**(2026 Winter · Shanghai & Hangzhou)이 완성된 매거진으로 열립니다.
2. `＋ 사진 올리기` / 표지의 `＋ 내 여행 만들기`로 사진을 고르거나 드래그해 놓으면,
   - EXIF의 촬영 일시(`DateTimeOriginal`)로 날짜별 챕터를 자동으로 나누고
   - GPS 위도·경도를 읽어 동선 지도에 번호 마커와 경로를 그립니다.
   - EXIF가 없는 사진은 파일 수정일(없으면 현재 날짜)로 안전하게 묶습니다.
   - 사진은 브라우저에서 긴 변 1200px JPEG로 줄여 IndexedDB에 저장하므로 새로고침해도 유지됩니다.
3. 표지 제목·부제·기간·도시, 날짜별 제목·메모, 사진 캡션·장소는 **바로 탭해서 수정**합니다.
4. 사진을 탭하면 편집 시트가 열려 장소·캡션·날짜 변경, 순서 바꾸기, 그날의 대표 사진·표지 지정, 사진 빼기가 됩니다.
5. `PDF / 인쇄`는 A4 매거진 전용 인쇄 스타일로 표지·목차·Day별 페이지를 출력합니다.
6. 왼쪽 위 `Voyage Journal`을 누르면 여행 목록(전환·삭제), 샘플 보기, JSON 내보내기·불러오기가 있습니다.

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
app.js                     모든 기능 (vanilla JS, 외부 서비스 없음)
sw.js                      오프라인 앱 셸 캐시
manifest.webmanifest       PWA 매니페스트
icons/                     icon.svg · icon-32/180/192/512.png
vendor/                    leaflet.js · leaflet.css · exifr.full.umd.js (로컬 번들)
assets/fonts/              Cormorant Garamond(latin) · Gowun Batang(한글 세리프) — self-hosted
assets/sample/             샘플 여행 사진 8장 (WebP)
```

## 사진·글꼴·지도 출처

- 샘플 여행 사진은 이 프로토타입용으로 생성한 이미지입니다.
- 지도 타일 © OpenStreetMap contributors, 지도 라이브러리 Leaflet (BSD-2-Clause).
- EXIF 파싱 exifr (MIT).
- 글꼴: Cormorant Garamond, Gowun Batang (SIL Open Font License 1.1).
