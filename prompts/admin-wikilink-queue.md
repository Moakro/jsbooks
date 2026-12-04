# Admin 도구: 위키링크 검수 큐 UI

## 배경 (꼭 읽어줘)

증산계열 경전 본문(`content/scripture/<slug>/**/*.md`)에 인물·장소·도수·용어·시기 카드 wikilink 를 지속적으로 보강하는 작업이 필요. 신규 경전 추가 시·기존 경전의 새 alias 등록 시마다 재실행해야 함.

**이미 있는 인프라:**

- `scripts/scan-scripture-wikilinks.ts` — vault 의 markdown 을 스캔, 카드 manifest(alias 포함) 와 매칭, **검수 큐 markdown 파일**을 출력. 출력 형식 예시(이미 존재함, `content/_data/connective-merge-review-queue.md` 같은 파일 — 정확한 출력 경로·포맷 확인 필요):

  ```
  - [ ] places/목천포  ←  ./scripture/cheonjigaebyeokgyeong/4/7.md  L120  '...이리 목천포에 계시며...'
  - [ ] people/강순임  ←  ./scripture/hwaeundang-silgi/2.md  L35  '...따님 강순임(화은당)을 낳으셨고...'
  ```

  (체크박스 항목 = "이 후보를 적용". 빈 박스 = "skip")

- `scripts/apply-wikilink-queue.ts` — 큐 파일 읽어 **체크된 항목만** vault 의 해당 .md 에 wikilink 적용. `--all` 옵션도 있음. **vault 수정 전 `content/.bak/<timestamp>/` 자동 백업** (CLAUDE.md 규칙).

**아직 없는 부분 = 이번 작업:**

GitHub PR 의 체크박스 마크다운 검수는 항목 수십~수백 단위에서 컨텍스트 미리보기가 어렵고 스크롤 지옥. **dev-only admin 페이지**로 검수 UX 를 개선한다.

## 참고할 기존 패턴

이미 같은 패턴의 dev-only admin 도구가 운영 중:

- 페이지: `src/pages/admin/canonical-mapping/index.astro` (+ `[vol]/...`)
- 서버 사이드 vault 쓰기 API: `scripts/vite-canonical-mapping.mjs` (dev-only Vite plugin)
- 운영 빌드에는 plugin 자체가 안 들어가서 vault write 경로가 존재 ✗

이 패턴을 그대로 복제해서 `wikilink-queue` 용 plugin + 페이지를 만든다.

---

## 1단계 — 점검 (사용자 승인 대기)

### 점검 항목

1. **현재 scan 스크립트 출력 정확히 확인:**
   - `pnpm tsx scripts/scan-scripture-wikilinks.ts --help` (또는 헤더 주석) 확인해서 인자·플래그 파악
   - 실제 실행(scan only — vault 안 건드림): 어디로 파일을 출력하는지, 항목 라인 정확한 포맷, 메타데이터 컬럼(파일 경로·라인 번호·매칭된 원문 snippet·카드 종류·후보 카드 slug·confidence) 확인
   - 출력 파일이 단일인지, 경전별 분리인지

2. **`apply-wikilink-queue.ts` 입력 포맷 확인:**
   - 어떤 형식 라인을 "적용" 으로 인식하는지
   - 라인 부분 수정/주석 추가가 가능한 형식인지
   - `--all` vs 체크박스 인식 로직

3. **`vite-canonical-mapping.mjs` 구조 파악:**
   - dev-only 어떻게 보장되는지 (NODE_ENV / `command === 'serve'` 등)
   - endpoint 패턴 (예: `POST /__canonical/save`)
   - vault 경로 결정 방식 (`VAULT_PATH` env? 프로젝트 루트?)

4. **결정해야 할 것:**
   - admin 페이지를 단일 페이지로 (모든 후보 한 화면) 할지 / 경전별 라우트(`/admin/wikilink-queue/<slug>/`) 로 나눌지
   - 카드 종류별 필터 (인물/장소/도수/용어/시기) UI 위치
   - confidence (있다면) 정렬·임계값 필터 UX
   - 큐 파일은 매번 새로 scan 결과로 덮어쓰는 게 맞는지 / merge 가능한지
   - "선택 적용" 후 큐 파일을 어떻게 처리할지 (적용된 항목 제거? 별도 archive 로?)

### 결과 보고

- 위 4가지 결정 안에 추천을 1줄씩 포함
- Discord 알림: `~/.claude/hooks/notify-discord.sh progress "1단계 점검 완료, 진행 대기"`
- **사용자 "진행" 답할 때까지 대기.**

---

## 2단계 — 자동 (승인 후 일임)

### 구현

1. **Vite plugin** — `scripts/vite-wikilink-queue.mjs` (canonical-mapping plugin 패턴 그대로):
   - `GET /__wikilink-queue/load` — 큐 markdown 파일 파싱해서 JSON 반환 (항목 배열: `{ id, scripture, file, line, snippet, cardKind, cardSlug, suggestedAlias, checked: bool }`)
   - `POST /__wikilink-queue/scan` — `pnpm tsx scripts/scan-scripture-wikilinks.ts` 실행 후 큐 파일 새로 생성, 결과 JSON 반환 (재스캔 트리거)
   - `POST /__wikilink-queue/apply` — body 로 `{ ids: string[] }` 받아 해당 항목만 체크 표시된 큐 파일 임시 작성 후 `pnpm tsx scripts/apply-wikilink-queue.ts <tmp>` 실행. 적용 후 큐 파일에서 제거하거나 archived 표시. **vault 백업은 apply 스크립트가 이미 함.**
   - 모두 dev-only (`if (command !== 'serve') return;` 가드)

2. **Admin 페이지** — `src/pages/admin/wikilink-queue/index.astro`:
   - 단일 페이지 (1단계 결정 결과에 따라 라우트 변경)
   - 좌측 필터 사이드바: 경전 slug, 카드 종류, confidence 임계값(있을 경우), 체크 상태
   - 메인 영역: 카드 목록 (각 카드 = 1 후보)
     - 헤더: `places/목천포 ← cheonjigaebyeokgyeong/4/7.md L120` (파일 경로 클릭 시 GitHub blob URL 새 탭? — 선택)
     - 본문: `...이리 [목천포]에 계시며...` (매칭 위치 강조)
     - 우측: 체크 토글 + "skip 사유" 자유입력란(optional)
   - 상단 액션바: `[재스캔] [선택 N건 적용] [전체 선택] [전체 해제]`
   - 적용 후 toast/snackbar 로 결과 표시 (성공 항목 수·실패 항목 수·백업 경로)

3. **검증:**
   - `pnpm dev` 띄우고 `/admin/wikilink-queue/` 진입
   - 재스캔 → 후보 로드 확인
   - 1~2개 항목 체크 → 적용 → vault 의 해당 markdown 에 `[[목천포]]` 형태로 들어갔는지 git diff 로 확인
   - `content/.bak/<timestamp>/` 백업 생성 확인
   - `pnpm build` 통과 (admin 페이지 자체는 prod 빌드에서 제외되거나, 들어가더라도 vault write endpoint 부재 검증)

4. **PR:**
   - `feat/admin-wikilink-queue` 브랜치
   - 명시적 파일만 `git add` (vault 자체 수정은 PR 에 포함 ✗ — 도구 코드만)
   - `gh pr create` 로 PR 생성. 본문에 사용법 + 안전망(백업·dev-only) 명시.

### 범위 밖 (이번 작업 ✗)

- cron 자동 스캔 (별도 작업으로 나중에)
- AI 보강 매칭 (Claude API 호출로 동명이인 판별 등 — 별도 작업)
- 큐의 항목별 "원본 컨텍스트 더 보기" diff 미리보기 같은 고급 기능 — MVP 후 개선
- 운영 배포 (admin 페이지는 dev-only)

---

## 3단계 — 머지 (사용자 직접)

PR URL 알림 후 **사용자가 GitHub UI 에서 직접 머지**. `gh pr merge` 자동 실행 ✗.

---

## 승인 포인트 — 총 2회

1. 1단계 점검 결과 후 사용자 "진행" 답할 때까지 대기
2. PR 생성 후 머지 직전 (사용자가 GitHub UI 에서 직접 머지)

## 중간 알림 — Discord (#jsbooks-progress 채널)

- 1단계 점검 결과 직후: `~/.claude/hooks/notify-discord.sh progress "1단계 점검 완료, 진행 대기"`
- vite plugin + 어드민 페이지 골격 완성: `~/.claude/hooks/notify-discord.sh progress "구현 완료, dev 검증 진입"`
- dev 검증 통과 (1~2건 실제 적용 + 백업 확인): `~/.claude/hooks/notify-discord.sh progress "dev 검증 OK"`
- PR 생성: `~/.claude/hooks/notify-discord.sh action "PR #XX 생성: <URL>"`
- 오류/멈춤: `~/.claude/hooks/notify-discord.sh error "<요약>"`

`notify-discord.sh` 는 cwd 의 git root basename → `DISCORD_WEBHOOK_JSBOOKS` 자동 선택. action·error 는 사용자 ID 멘션 포함 → 모바일 푸시. `notify-slack.sh` 는 백업으로만 남아있음, 사용 ✗.

## 안전·범위

- vault markdown 수정은 검증 단계에서만(1~2건). 본 작업의 산출물 = 도구 코드. 대량 적용은 사용자 권한.
- `scripts/vite-canonical-mapping.mjs` 의 dev-only 가드 패턴 그대로 따를 것.
- 큐 파일·apply 스크립트의 기존 동작에 의존하므로 그쪽 로직은 **읽기만** 하고 변경 ✗. (필요하다면 별도 PR 로 분리.)
- 운영 배포 ✗.
