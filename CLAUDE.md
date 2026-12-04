# jsbooks — Claude 컨텍스트

증산계열 경전 디지털화 프로젝트. 옵시디언 vault(= repo `content/`) → Astro 빌드 → Cloudflare Pages 정적 호스팅. 댓글·사용자 데이터는 Cloudflare D1.

## 핵심 위치

```
~/Dev/svelte/jsbooks/                  # repo (이 디렉토리)
  content/                             # 옵시디언 vault root + 빌드 입력 (단일 진실)
    scripture/                         # 경전 markdown
    scripture/_mappings/               # canonical 한자↔한글 매핑 JSON
    _data/correspondences.{yml,json}   # cross-scripture 매칭 데이터
    .obsidian/                         # 옵시디언 설정 (gitignored)
    .bak/<timestamp>/                  # admin 도구 자동 백업 (gitignored)
  src/pages/library/<slug>/            # 경전별 라우트
  src/pages/admin/canonical-mapping/   # 관리자 매핑 도구 (dev only)
  scripts/vite-canonical-mapping.mjs   # dev-only Vite plugin (vault 쓰기 API)

# .env
VAULT_PATH=/home/azgian/Dev/svelte/jsbooks/content   # vault root override
```

> 참고: 이전에는 `~/Vault-jsbooks/` 별도 디렉토리에서 편집 후 `pnpm sync:vault`로 content/에 rsync했으나, 이제 vault root 자체가 `content/`라 sync 단계 없음. 이전 vault 디렉토리는 보관용으로만 남음.

## 등록된 경전 (slug → URL)

- `cheonjigaebyeokgyeong` (천지개벽경) — 정식판, 한자 + 한글 매핑
- `cheonjigaebyeokgyeong-hangeul` — 임시 한글본 백업 (admin only)
- `donggokbiseo` (동곡비서) — 단일 한글본 평면 시퀀스
- `hwaeundang-silgi` (화은당실기) — 8장 + 서문 + 부록

## 절 anchor 형식

- 천지개벽경: `편-장-절` (예: `1-1-3`), 서문은 `preface-N`
- 동곡비서: 평면 N (예: `42`)
- 화은당실기: `장-절` (예: `3-7`), 서문/부록은 단락 본문 (anchor 없음)

## 일상 명령

```bash
pnpm dev                # 로컬 dev (port 4321)
pnpm build              # 정적 빌드 + Pagefind 인덱싱
pnpm build:correspondences  # AI 임베딩 기반 cross-ref 재생성
git push                # → CF Pages 자동 배포
git commit -m "... [skip ci]"  # 빌드 스킵 (백업 push 등)
```

## 데이터 흐름

| 데이터 | 저장 위치 | 사이트 영향 |
|---|---|---|
| 경전 본문 | content/scripture/ (옵시디언 vault) → 빌드 정적 자원 | 정적 |
| 매핑 JSON | content/scripture/_mappings/ | 정적 |
| correspondences yml/json | content/_data/ | 정적 |
| 댓글·사용자 | Cloudflare D1 | 동적 |

## 커밋 메시지 규칙 (Changelog 노출)

`src/components/Changelog.astro` 는 commit body 의 `--public <메시지>` 토큰이 있는 커밋만 사이트 Changelog 에 노출한다(`src/lib/history.ts` `displayMessageForCommit`). **vault scripture·archive 변경 커밋은 AI 가 자체 판단으로 `--public` 토큰을 채워서 커밋**해야 한다(옛 메타-AI 총괄 패턴의 빈자리 대체).

**적용 대상** (`--public` 필수):
- `content/scripture/<slug>/*.md` (slug ≠ `_*`)
- `content/{dates,dosu,people,places,terms}/<slug>.md`

**제외**:
- `content/scripture/_mappings/**`, `content/_data/**`, `cheonjigaebyeokgyeong-hangeul`(admin 백업), src/·script·설정·빌드.

**메시지**: 한국어, 운영자 알림 톤, 구체적(경전명·건수). 예: `화은당실기 wikilink 보강 (121건)`, `장소 추가: 목천포 · 종남산`.

**포맷** (커밋 body 안):
```
--public 화은당실기 인물·장소·용어 wikilink 자동 보강 (121건)
```
빈 줄로 분리, 다음 빈 줄/`--token`까지 multi-line 인정. 상세 룰은 메모리 `feedback_commit_public_token.md` 참조.

## 메모리

자세한 결정·진행 상황은 `~/.claude/projects/-home-azgian-Vault/memory/MEMORY.md`에 인덱싱되어 있음. 특히:

- `project_jsbooks.md` — 프로젝트 개요
- `project_jsbooks_canonical_scripture_model.md` — 천지개벽경 한자/한글 모델
- `project_jsbooks_canonical_mapping_tool.md` — 매핑 도구 진행상태
- `feedback_jsbooks_*` — UI·톤·작업 규칙

## 안전 규칙 (요약)

- vault markdown 변경 시 `content/.bak/<timestamp>/` 자동 백업 (admin 도구, gitignored)
- 사용자 매핑 작업 중 파일 임의 수정 금지 (`feedback_jsbooks_dont_touch_user_work.md`)
- AI 1차 매칭 결과는 vault 안 건드림 (correspondences.yml만)

## Orca 워커용 (미니PC worktree 작업)

작업은 Orca worktree마다 한다. 원래 폴더(`~/Dev/svelte/jsbooks`, main)에서는 작업하지 않는다.

### 준비 (orca.yaml `scripts.setup`이 자동으로 함)
- 원래 폴더의 `.env`를 복사(권한 600). **`VAULT_PATH` 줄은 빼고** 복사 → admin 도구가 이 worktree의 `content/`를 쓴다. `.env`를 손으로 만들 때도 `VAULT_PATH`를 원래 폴더로 두지 않는다(main vault를 고치게 됨).
- `.dev.vars`(루트·`comments-worker/`·`worker/`)가 원래 폴더에 있으면 복사. 지금은 없다.
- `pnpm install --frozen-lockfile`. pnpm 10이 esbuild·sharp·workerd 빌드 스크립트를 건너뛰었다고 안내하지만 빌드·dev에는 지장 없다(`pnpm approve-builds` 불필요).
- `.env`·`.dev.vars` 값은 출력·커밋하지 않는다.

### 명령
| 목적 | 명령 | 비고 |
|---|---|---|
| dev | `pnpm dev` | 포트: main 4321, worktree는 폴더 이름 해시로 4400~4899(시작 로그에서 확인). `PORT=4321 pnpm dev`로 고정 가능 |
| 빌드 | `pnpm build` | history·scripture-versions 생성 → astro build → pagefind. 1~2분 |
| 테스트 | `node scripts/test-admin-actions.mjs` | admin 매핑 helper 단위 시험(19건) |
| lint/타입 | 없음 | lint·`astro check` 설정 없음. `pnpm build` 통과를 기준으로 한다 |

- 카카오맵 키는 `localhost:4321`에만 등록돼 있다. 지도 화면을 확인할 때만 `PORT=4321 pnpm dev`(다른 dev 서버가 4321을 쓰고 있지 않은지 `ss -ltnp`로 먼저 확인).
- dev 모드는 `/api/*`(댓글·로그인·소식 등, `comments-worker`)를 프록시하지 않는다. 사이트 dev 화면에서 API 호출은 실패하는 것이 정상.
- dev 서버를 내릴 때 `pkill -f` 금지 — `ss -ltnp`로 포트 PID → cwd 확인 → `kill -INT -- -PGID`.

### 로컬 D1 (comments-worker)
반드시 `comments-worker/` 안에서 `-c wrangler.toml`을 붙인다(안 붙이면 루트 `wrangler.jsonc`를 잡아 "Couldn't find a D1 DB" 오류).
```bash
cd comments-worker
npx wrangler d1 execute jsbooks-db --local -c wrangler.toml --file schema.sql   # schema.sql = 최신 전체 스키마(마이그레이션 누적 반영)
npx wrangler d1 execute jsbooks-db --local -c wrangler.toml --command "select count(*) from news"
npx wrangler dev -c wrangler.toml --local --port 88xx   # 포트는 worktree마다 다르게. GET /api/news → {"news":[]}
```
- 로컬 DB는 `comments-worker/.wrangler/`(gitignored, worktree마다 따로).
- 새 마이그레이션은 `comments-worker/migrations/<날짜>-<이름>.sql`로 추가하고 `schema.sql`에도 같은 변경을 반영한다. 로컬 적용은 `--local --file migrations/<파일>`.
- 로그인(Google OAuth)은 `GOOGLE_CLIENT_ID`·`GOOGLE_CLIENT_SECRET`·`AUTH_SECRET` 시크릿이 필요해 로컬에선 안 된다(.dev.vars 없음).
- `--json` 출력 앞에 안내 줄이 섞일 수 있으니 파싱 전에 `| sed -n '/^\[/,$p'`.

### 금지
- `--remote`가 붙은 D1 명령, `wrangler deploy`, `pnpm deploy`, `scripts/deploy-comments-worker.sh` — 운영 반영은 오너만 한다.
- main 직접 push, `gh pr merge`. main 머지 = Cloudflare Workers Builds 자동 배포이므로 PR까지만.
- 오너가 vault(content/)에서 하던 작업 파일을 임의로 고치지 않는다.
