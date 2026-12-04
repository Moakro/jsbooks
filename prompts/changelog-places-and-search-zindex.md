# Changelog 검색 z-index 수정 + 장소(목천포·종남산) 추가 + 내역 wikilink 렌더링

## 배경

홈 화면 우상단 검색 버튼을 클릭해 열리는 SearchBox 패널이 그 아래 Changelog 박스의 헤더(타이틀바)에 덮인다는 사용자 보고. 검색 패널은 `position: fixed; z-index: 50` (src/components/SearchBox.svelte:411-428)인데 화면상 Changelog 헤더가 더 위에 그려져 검색 결과 일부가 가려짐.

동시에 사용자가 "목천포(木川浦)"와 "종남산(終南山)" 두 장소(places)를 신규 등록 요청하고, 이를 Changelog에 한 줄로 표시하되 내역 안의 "목천포" / "종남산" 텍스트가 경전 본문의 wikilink와 동일하게 클릭 시 SideCard로 열리길 원함.

## 작업 범위

세 갈래 변경을 **하나의 PR**에 묶음:

1. **장소 카드 2건 신규 등록** (content/places/)
2. **SearchBox 패널 z-index 상향** (Changelog 헤더보다 위)
3. **Changelog 내역에 wikilink 렌더링 활성화** + 이번 장소 추가 내역을 사용자 공개 메시지로 노출

## 1. 장소 카드 — content/places/

기존 [content/places/객망리.md](content/places/객망리.md)의 frontmatter/body 컨벤션 그대로. wikilink는 절 anchor가 있는 한자 정식판(`cheonjigaebyeokgyeong`) 챕터 파일·화은당실기 챕터 파일을 가리킴.

### content/places/목천포.md (신규)

```markdown
---
type: place
name: 목천포
name_hanja: 木川浦
region: 호남 이리(裡里)
status: stub
---

# 목천포 (木川浦)

호남 이리(裡里) 갯가. [[강증산]]이 갑진년 배를 타고 천기(天氣)와 감응한 자리이자, 훗날 [[화은당]] 선사가 죽음을 결심하고 찾은 갈대밭이며 정사 [[김병철]]과 처음 만난 자리.

## 천지개벽경 등장

- [[04-07_장]] 4-7-10 — 갑진년, 이리 목천포에서 배를 타시니 천기가 그 모습을 본뜨고 노를 저으시니 천기가 모습을 나타내거늘 “나는 동정을 사사로이 하지 못하느니라” 말씀하심

## 화은당실기 등장

- [[02_제2장]] 2-1 — 선사가 죽음을 결심하고 목천포 갯가 갈대밭을 찾으심. 성부의 경책 끝에 정사 [[김병철]]과 첫 대면
- [[08_제8장]] 8-3 — 선사가 "선사님과 목천포에서 만난 뒤로 이십사년"이라 회고
```

근거: 천지개벽경 4-7-10 (cheonjigaebyeokgyeong/04_갑진편/04-07_장.md line 35), 화은당실기 2장 1절·8장 3절 (hwaeundang-silgi/02_제2장.md ^2-1, hwaeundang-silgi/08_제8장.md ^8-3)에서 "목천포" / "木川浦" 명시 확인.

### content/places/종남산.md (신규)

```markdown
---
type: place
name: 종남산
name_hanja: 終南山
region: 밀양 구배리
status: stub
---

# 종남산 (終南山)

경남 밀양에 위치한 산. 6·25 전쟁 중 [[화은당]] 일행이 성부의 명을 받고 피난한 곳으로, 산기슭 구배리 이화학의 집에 거처를 정하고 천지 치성과 공사를 이어감.

## 화은당실기 등장

- [[07_제7장]] 7-12 — 6·25 전쟁 발발 후 성부의 명으로 밀양 종남산 구배리 이화학 집에 거처를 정하고, 산 위 미군 방위진의 포성 속에서 풍악·치성·공사를 이어감. 마을 사람들이 이화학을 "종남산 호랑이"라 부름
```

근거: 화은당실기 7장 12절 (hwaeundang-silgi/07_제7장.md ^7-12)에서 "종남산 구배리"·"종남산 호랑이" 명시 확인.

## 2. SearchBox z-index 상향

[src/components/SearchBox.svelte:411-428](src/components/SearchBox.svelte#L411-L428):

```css
.search-panel {
  position: fixed;
  top: var(--header-h, 64px);
  ...
  z-index: 50;       /* ← 100으로 변경 */
}
```

- 현재 `z-index: 50` → **`z-index: 100`** 으로 상향.
- 근거: SideCard 모바일 sheet는 `z-index: 70` (src/components/SideCard.svelte:1496), SideCard handle 80 (line 1139). 검색 패널은 SideCard보다도 위에 떠야 검색→카드 클릭 흐름이 안정. 100이면 사이트 header(z-index: 10), SideCard(70~80) 위에 안전하게 위치.
- 다른 곳에 새 z-index 추가하거나 Changelog의 stacking context를 만지는 식 ✗ (Changelog는 normal flow에 두고 검색만 올림).

## 3. Changelog wikilink 렌더링 + 공개 내역 추가

### 3-A. Changelog.astro 수정

[src/components/Changelog.astro](src/components/Changelog.astro):

현재:
```astro
---
import { aggregateChangelog } from "../lib/history";
...
const recent = aggregateChangelog().slice(0, limit);
---
...
<span class="subject">{r.message}</span>
```

문제: `{r.message}` 는 평문 렌더링이라 `[[목천포]]` 같은 wikilink 텍스트가 그대로 보임.

수정:

1. frontmatter에서 manifest 로드 + 메시지 미리 렌더링:

```astro
---
import { aggregateChangelog } from "../lib/history";
import { relativeTime, absoluteTime } from "../lib/relative-time";
import { buildCardManifest } from "../lib/manifest";
import { renderWikilinks } from "../lib/wikilink";
import Icon from "./Icon.svelte";

interface Props {
  limit?: number;
}
const { limit = 30 } = Astro.props;

const manifest = await buildCardManifest();
const recent = aggregateChangelog().slice(0, limit).map((r) => ({
  ...r,
  messageHtml: renderWikilinks(r.message, manifest),
}));

function changelogDate(iso: string): { label: string; abs: string } {
  // (그대로 유지)
}
---
```

2. 본문에서 set:html로 출력:

```astro
<span class="subject" set:html={r.messageHtml} />
```

(자동 닫힘 태그로 바꿈 — 인터폴레이션 자식과 set:html 동시 사용 불가)

3. wikilink 클릭 → SideCard 오픈 동작은 layout/Base.astro 글로벌 핸들러가 `a.wikilink[data-card-kind][data-card-slug]`를 가로채므로 별도 작업 불필요. 확인만.

### 3-B. SideCard 동작 검증

`renderWikilinks`가 만드는 마크업은 `<a class="wikilink" href="/archive/places/목천포/" data-card-kind="places" data-card-slug="목천포">목천포</a>` (src/lib/wikilink.ts:95-112). Changelog 박스 안에서 클릭 시 다음이 일어나야 함:

1. Base.astro의 wikilink 핸들러가 click 가로채기
2. SideCard.svelte가 places/목천포 카드 열기
3. 새 탭/페이지 이동 ✗ (a 태그지만 preventDefault)

dev 검증 시 홈에서 Changelog "목천포" 클릭 → SideCard 우측 슬라이드 열리고 안에 목천포 카드 본문 표시되는지 확인.

### 3-C. --public 토큰으로 공개 내역 노출

[src/lib/history.ts:62-71](src/lib/history.ts#L62-L71)에 따라 commit body에 `--public` 토큰이 있어야 Changelog에 자동 노출. 이번 PR의 메인 commit message:

```
feat(home): 검색 z-index 상향 + Changelog wikilink 렌더링 + 장소 2건

--public
장소 추가: [[목천포]] · [[종남산]]
```

(또는 single-line 형식: `--public 장소 추가: [[목천포]] · [[종남산]]`)

이 PR이 머지되면 build-history가 갱신되고 다음 build/배포 시 Changelog 최상단에 위 메시지가 노출되며, 거기서 "목천포"/"종남산"이 SideCard 트리거 wikilink로 렌더링됨.

## 작업 흐름

main 베이스로 신규 브랜치 `feat/changelog-places-search-zindex` 생성.

### 1단계 — 점검 (사용자 승인 대기)

- `git fetch origin && git log origin/main..main` — 최신 동기화 확인
- 다음 파일이 main에 없음을 확인 (이번 PR에서 신규 생성):
  - `content/places/목천포.md`
  - `content/places/종남산.md`
- 다음 파일들의 현 상태가 위 진단과 일치하는지 직접 확인:
  - src/components/SearchBox.svelte line 411-428 (`.search-panel` z-index: 50)
  - src/components/Changelog.astro (message 평문 렌더링)
  - src/lib/wikilink.ts (renderWikilinks export 시그니처)
  - src/lib/manifest.ts (buildCardManifest export)
  - src/lib/history.ts (--public 토큰 파서)
- 천지개벽경/화은당실기 본문에서 "목천포"·"종남산" 등장 절 anchor 재확인:
  - `grep -n "목천포\|木川浦" content/scripture/cheonjigaebyeokgyeong/04_갑진편/04-07_장.md`
  - `grep -n "목천포" content/scripture/hwaeundang-silgi/02_제2장.md content/scripture/hwaeundang-silgi/08_제8장.md`
  - `grep -n "종남산" content/scripture/hwaeundang-silgi/07_제7장.md`
- buildCardManifest가 places 추가만으로 자동 등록되는지(별도 manifest 갱신 스크립트 불필요한지) 확인
- 결과 보고 후 **사용자 "진행" 답할 때까지 대기**

### 2단계 — 자동 (승인 후 일임)

- content/places/목천포.md, content/places/종남산.md 신규 작성 (위 본문 그대로)
- src/components/SearchBox.svelte z-index 50 → 100
- src/components/Changelog.astro frontmatter에 buildCardManifest + renderWikilinks 적용, subject를 set:html로 출력
- `pnpm dev` (port 4321)로 dev 서버 띄우고 실제 동작 확인:
  - 홈 진입
  - 우상단 검색 아이콘 클릭 → 패널 열림. "종남산" 입력 시 패널이 Changelog 헤더 위에 완전히 올라오는지 (가림 없음) 확인. 패널 닫기.
  - Changelog 박스에 "장소 추가: 목천포 · 종남산" 한 줄 표시 확인. (이번 commit의 --public이 build-history에 반영돼야 보임 → 필요 시 history.json 재생성: `pnpm build:history` 또는 build 스크립트 1회 실행)
  - "목천포" 텍스트 hover 시 wikilink 스타일링(밑줄·색), 클릭 시 SideCard에 목천포 카드 열리는지 확인
  - "종남산"도 동일하게 검증
  - /archive/places/목천포/ 와 /archive/places/종남산/ 직접 접근 시 카드 본문 정상 렌더 확인
- `pnpm build` 통과 확인 (build-history 자동 갱신 포함)
- `git add` 명시적 파일만 (content/places/목천포.md, content/places/종남산.md, src/components/SearchBox.svelte, src/components/Changelog.astro, 그리고 build-history가 갱신한 src/data/history.json)
- commit message는 위 3-C의 형식 (--public 토큰 포함)
- push, `gh pr create`

### 3단계 — 머지 (사용자 직접)

PR URL 알림 후 **사용자가 GitHub UI에서 직접 머지**. `gh pr merge` 자동 실행 ✗.

## 안전·범위

- 수정 범위는 SearchBox.svelte z-index, Changelog.astro frontmatter+template, 신규 places 파일 2건.
- SideCard.svelte, wikilink.ts, history.ts, manifest.ts 손대지 말 것.
- 이번 작업 외 다른 z-index, Changelog 스타일, 다른 places 파일 손대지 말 것.
- 다음 미커밋 파일은 사용자 작업 중이므로 절대 건드리지 말 것 (T14에서 진행 중):
  - `M content/people/강증산.md`
  - `?? content/_data/connective-merge-review-queue.md`
- 운영 배포(wrangler, --remote, kamal 등) 자동 실행 ✗.

## 승인 포인트 — 총 2회

1. 1단계 점검 결과 후 사용자 "진행" 답할 때까지 대기
2. PR 생성 후 머지 직전 (사용자가 GitHub UI에서 직접 머지)

## 중간 알림 — Discord (#jsbooks-progress 채널)

- 1단계 점검 결과 직후: `~/.claude/hooks/notify-discord.sh progress "점검 완료, 진행 대기"`
- 핵심 수정+dev 검증 완료: `~/.claude/hooks/notify-discord.sh progress "수정 적용, dev 검증 OK (z-index/wikilink/places)"`
- PR 생성: `~/.claude/hooks/notify-discord.sh action "PR #XX 생성: <URL>"`
- 오류/멈춤: `~/.claude/hooks/notify-discord.sh error "<요약>"`

notify-discord.sh는 cwd 기반 git root basename → `DISCORD_WEBHOOK_JSBOOKS` 자동 선택. action·error는 사용자 ID 멘션 포함 → 모바일 푸시. notify-slack.sh는 백업으로 남아있지만 사용 ✗.
