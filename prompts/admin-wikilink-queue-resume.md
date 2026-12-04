# Admin 도구: 위키링크 검수 큐 UI — 2단계 즉시 진입

## 컨텍스트

이전 세션(`66e31218-0272-4e11-b346-b99944e9442c`)에서 **1단계 점검은 완료**했음.
원본 프롬프트는 `prompts/admin-wikilink-queue.md` 참조 (배경·구현 사양·검증 절차 그대로 적용).

**사용자가 4개 결정안 확정:**

1. **라우트 구조**: 단일 페이지 `/admin/wikilink-queue/` (경전별 분리 ✗)
2. **필터 UI**: 좌측 사이드바 (canonical-mapping 패턴 그대로)
3. **재스캔 동작**: 큐 파일 매번 덮어쓰기 (merge ✗)
4. **적용 후 처리**: 적용된 라인 큐에서 제거

→ **1단계 승인 대기 생략. 바로 2단계 구현 시작.**

---

## 2단계 — 구현 (원본 프롬프트 §2단계 그대로)

핵심만 재요약:

1. **Vite plugin** `scripts/vite-wikilink-queue.mjs` (canonical-mapping plugin 패턴 복제, dev-only 가드 포함):
   - `GET /__wikilink-queue/load` — 큐 markdown 파싱 → JSON
   - `POST /__wikilink-queue/scan` — `pnpm tsx scripts/scan-scripture-wikilinks.ts` 실행 후 큐 덮어쓰기, 결과 JSON
   - `POST /__wikilink-queue/apply` — `{ ids: string[] }` 받아 체크 표시된 임시 큐 작성 → `pnpm tsx scripts/apply-wikilink-queue.ts <tmp>` 실행 → 큐에서 적용된 라인 제거

2. **Admin 페이지** `src/pages/admin/wikilink-queue/index.astro`:
   - 단일 페이지
   - 좌측 사이드바: 경전 slug 필터 / 카드 종류 필터 / confidence 임계값(있으면) / 체크 상태
   - 메인: 후보 카드 목록 (헤더 `places/목천포 ← cheonjigaebyeokgyeong/4/7.md L120` + 본문 매칭 강조 snippet + 체크 토글 + skip 사유 optional)
   - 상단 액션바: `[재스캔] [선택 N건 적용] [전체 선택] [전체 해제]`
   - 적용 결과 toast (성공·실패·백업 경로)

3. **검증** (`pnpm dev` → `/admin/wikilink-queue/` 진입):
   - 재스캔 → 후보 로드
   - 1~2건 체크 → 적용 → vault 의 `.md` 에 `[[목천포]]` 형태 적용 확인 (git diff)
   - `content/.bak/<timestamp>/` 백업 생성 확인
   - `pnpm build` 통과 (admin 페이지는 dev-only — 빌드에서 사실상 무력화)

4. **PR**:
   - 브랜치 `feat/admin-wikilink-queue`
   - 명시 파일만 `git add` (vault markdown 수정 검증 산출물 포함 ✗ — 도구 코드만)
   - `gh pr create` (사용법·dev-only·백업 안전망 본문 명시)

### 범위 밖 (이번 작업 ✗)
- cron 자동 스캔, AI 보강 매칭, "원본 컨텍스트 더 보기" diff 미리보기, 운영 배포

---

## 3단계 — 머지

PR URL 알림 후 **사용자가 GitHub UI 에서 직접 머지**. `gh pr merge` 자동 실행 ✗.

---

## 승인 포인트 — 총 1회 (1차 점검 승인 생략)

- ~~1차: 점검 결과 후 진행 대기~~ → **이미 완료, 생략**
- 2차: PR 생성 후 머지 직전 (사용자 직접 머지)

## 중간 알림 — Discord

- vite plugin + admin 페이지 골격 완성: `~/.claude/hooks/notify-discord.sh progress "구현 완료, dev 검증 진입"`
- dev 검증 통과 (1~2건 실제 적용 + 백업 확인): `~/.claude/hooks/notify-discord.sh progress "dev 검증 OK"`
- PR 생성: `~/.claude/hooks/notify-discord.sh action "PR #XX 생성: <URL>"`
- 오류/멈춤: `~/.claude/hooks/notify-discord.sh error "<요약>"`

## 안전·범위
- vault markdown 수정은 검증 단계에서만(1~2건). 산출물 = 도구 코드.
- canonical-mapping plugin 의 dev-only 가드 패턴 그대로.
- scan/apply 스크립트 로직은 **읽기만**, 변경 ✗.
- 운영 배포 ✗.
