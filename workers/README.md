# Voyage · Google 포토 앨범 프록시 — 1분 붙여넣기 배포 가이드

《Voyage》에 **구글 포토 앨범 링크**를 붙여넣어 사진을 불러오려면, 구글 포토를 대신 읽어 줄 작은 무료 서버(Cloudflare Worker) 하나가 필요해요.
설치할 것도, 카드 등록도 없어요. **무료 플랜(하루 10만 요청)** 안에서 충분히 써요.

> 이 Worker는 아무것도 저장하지 않아요. 앨범 링크를 받아 구글 포토에서 사진 목록만 읽어 돌려줘요.

---

## 준비물
- Cloudflare 계정 (dash.cloudflare.com — 이메일만 있으면 무료 가입, 30초)

## 1분 배포 — 코드 붙여넣기

1. <https://dash.cloudflare.com/> 에 로그인 → 왼쪽 메뉴 **Workers & Pages** → **Create** (또는 **Create Worker**)
2. 이름을 정해요. 예: `voyage-gphotos` → **Deploy**를 누르면 빈 Worker가 하나 만들어져요.
3. **Edit code** (코드 편집) 버튼을 눌러 편집 화면을 열어요.
4. 편집 화면의 기본 코드를 **전부 지우고**, 이 저장소의 [`workers/google-photos-proxy.js`](./google-photos-proxy.js) 내용을 **그대로 붙여넣어요.**
5. 오른쪽 위 **Deploy** → 잠시 뒤 배포 완료!
6. Worker 주소를 복사해요. 보통 이 모양이에요:
   ```
   https://voyage-gphotos.<내-서브도메인>.workers.dev
   ```
   주소 끝에 `/album` 같은 경로는 붙이지 말고 **도메인까지만** 복사하면 돼요.
   (브라우저에서 그 주소를 열면 `{"ok":true,...}` 가 보이면 정상이에요.)

## 《Voyage》에 붙여넣기

1. Voyage에서 **사진 올리기** → 맨 위 **구글 포토 앨범 링크** 칸 아래 **⚙ Cloudflare Worker 주소 설정**을 눌러요.
2. 방금 복사한 Worker 주소를 붙여넣고 **저장**.
3. 이제는 위 칸에 **구글 포토 앨범 링크**만 붙여넣고 **앨범 불러오기**를 누르면 끝!
   - Worker 주소는 이 기기(브라우저)에만 저장돼서 다음부터는 다시 넣을 필요가 없어요.

## 구글 포토 앨범 링크 만드는 법
- 아이폰/안드로이드 구글 포토 앱 → 앨범 → **공유** → **링크 생성** (권한: 링크가 있는 누구나)
- 링크 모양: `https://photos.app.goo.gl/…` 또는 `https://photos.google.com/share/…`
- 꼭 **공개(링크 공유)** 앨범이어야 해요. 비공개 앨범은 읽지 못해요.

---

## 동작 방식 (궁금할 때만)

| 요청 | 하는 일 | 응답 |
|---|---|---|
| `GET /` | 상태 확인 | `{ ok: true }` |
| `GET /album?url=<앨범 링크>` | 링크 → 앨범 페이지 → 첫 사진 목록 | `{ title, count, images: [{ url, width, height, createdTimestamp }], nextToken }` |
| `GET /album?cursor=<nextToken>` | 다음 페이지(구글은 한 번에 300장씩) | 같은 모양, `nextToken` 이 `null` 이면 끝 |
| `GET /thumb?url=<lh3.googleusercontent.com/pw/…>&w=400` | 썸네일만 받아 CORS 헤더(`Access-Control-Allow-Origin: *`)를 붙여 전달 | 이미지 (최대 w800) |

- **왜 Worker가 필요한가요?** 구글 포토 페이지는 브라우저에서 직접 부를 수 없게 막혀 있고(CORS), 사진 주소(`lh3.googleusercontent.com`)도 CORS 헤더가 없어서 《Voyage》의 자동 선별(dHash·선명도)이 캔버스를 못 읽어요. 이 Worker가 대신 읽어서 넘겨줘요.
- **왜 페이지가 나뉘나요?** 3333장짜리 앨범도 무료 Worker 한도 안에서 조금씩(300장씩) 안전하게 받아오려고 그래요. 《Voyage》가 `nextToken`을 따라 자동으로 끝까지 불러요.
- **개인정보**: Worker는 로그·DB·파일 저장이 없어요. 앨범 링크와 사진 주소는 요청마다 구글에 전달될 뿐이에요. 원본 사진 프록시는 하지 않고 썸네일만 받아요.
- **허용 호스트**: 앨범 링크는 `photos.app.goo.gl` · `photos.google.com`만, 썸네일은 `lh3.googleusercontent.com/pw/…` 만 받아요.

## 한도
- Cloudflare Workers 무료 플랜: 하루 100,000 요청 · 요청당 CPU 10ms.
- 3333장 앨범 1회 불러오기 = Worker 요청 약 12번(목록) + 분석용 썸네일 최대 480번 = 하루 한도 안에서 넉넉해요.
- 썸네일은 Worker 캐시 + 구글 CDN에 하루 동안 캐시돼서 사진을 다시 열 때는 요청이 거의 없어요.

## 문제가 생기면
- `404` / `Worker 주소를 찾을 수 없어요`: Worker 주소를 도메인까지만 붙여넣었는지 확인해요.
- `구글 포토 링크를 열지 못했어요`: 앨범 링크가 아직 공유 중인지(만료 안 됐는지), 권한이 "링크가 있는 누구나"인지 확인해요.
- `앨범에서 사진을 찾지 못했어요`: 빈 앨범이거나 비공개 앨범이에요.
- 코드를 고친 뒤에는 Cloudflare 편집 화면에서 **Deploy**를 다시 누르면 반영돼요.
