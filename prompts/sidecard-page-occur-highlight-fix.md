# SideCard "이 페이지에서 등장" 클릭 시 wikilink 하이라이트 미작동 수정

## 배경

`feat/sidecard-v3-fixes` 브랜치의 commit `406964a` ("feat(sidecard): 활성 탭 재클릭 → 목록 복귀 + 등장 anchor wikilink highlight")에서 도입된 기능이 의도대로 동작하지 않음.

증상: 자료(SideCard) 용어 카드(예: `조화선경`)의 "이 페이지에서 등장" 섹션에서 `^2-5-8` 같은 anchor를 클릭하면, 해당 절로 스크롤은 되지만 절 안의 `[[조화선경]]` wikilink가 1.5초 outline+배경 하이라이트되어야 하는데 아무 변화 없음.

## 원인

`src/components/SideCard.svelte`의 `flashWikilinksInVerse(anchor, kind, slug)`:

```js
function flashWikilinksInVerse(anchor: string, kind: string, slug: string) {
  const verseEl = document.getElementById(anchor);   // ← <h4 id="2-5-8"> 헤딩만 반환
  if (!verseEl) return;
  const sel = `a.wikilink[data-card-kind="${cssAttr(kind)}"][data-card-slug="${cssAttr(slug)}"]`;
  const wls = verseEl.querySelectorAll<HTMLElement>(sel);   // ← H4 안에는 wikilink 없음 → 빈 결과
  ...
}
```

DOM 구조 (`src/pages/library/cheonjigaebyeokgyeong/[vol]/[chap].astro` line 128~):

```astro
<section class="verse" data-sentence-num={s.sentenceNum}>
  <h4 class="verse-anchor-heading" id={s.anchor}>^{s.anchor}</h4>   ← id 위치
  <div class="verse-label">…</div>
  <div class="original-box" set:html={s.hanjaHTML} />               ← wikilink 위치
  <div class="verse-body" set:html={s.hangeulHTML} />               ← wikilink 위치
</section>
```

`getElementById(anchor)`는 anchor를 가진 **H4 헤딩**을 반환하지만, wikilink는 헤딩의 형제 `div`들 안에 있음 → querySelectorAll이 빈 NodeList → 하이라이트 미적용.

## 수정

H4의 부모 `section.verse`를 검색 루트로 변경:

```js
function flashWikilinksInVerse(anchor: string, kind: string, slug: string) {
  const headingEl = document.getElementById(anchor);
  const verseEl = headingEl?.closest("section.verse");
  if (!verseEl) return;
  const sel = `a.wikilink[data-card-kind="${cssAttr(kind)}"][data-card-slug="${cssAttr(slug)}"]`;
  const wls = verseEl.querySelectorAll<HTMLElement>(sel);
  wls.forEach((wl) => {
    wl.classList.remove("target-flash");
    void (wl as HTMLElement).offsetWidth;
    wl.classList.add("target-flash");
    window.setTimeout(() => wl.classList.remove("target-flash"), 1500);
  });
}
```

(타입은 svelte 파일 기존 스타일에 맞춰 조정. 핵심은 `headingEl?.closest("section.verse")`)

## 부수 확인 (수정은 별건이면 별도 PR 분리)

Base.astro의 `jumpAndFlash(id)`도 같은 이유로 `el.classList.add("flash")`가 H4에 붙음. CSS는 `.verse.flash` 만 매칭하므로 절 외곽선 깜빡임도 효과 없을 가능성 농후. 사용자가 명시적으로 보고한 건 wikilink 하이라이트뿐이지만, 1단계 점검에서 같이 확인해 보고 둘 다 같은 패턴이면 한 PR에 묶을지/별도로 갈지 사용자 확인 요청.

`jumpAndFlash` 수정 방향(필요 시):

```js
function jumpAndFlash(id: string) {
  const headingEl = document.getElementById(id);
  if (!headingEl) return;
  headingEl.scrollIntoView({ behavior: "smooth", block: "start" });
  const verseEl = (headingEl.closest("section.verse") as HTMLElement | null) ?? headingEl;
  verseEl.classList.remove("flash");
  void verseEl.offsetWidth;
  verseEl.classList.add("flash");
  window.setTimeout(() => verseEl.classList.remove("flash"), 1500);
}
```

(서문·동곡비서·화은당실기 등 다른 경전 페이지에서 anchor DOM 구조가 같은지 1단계 점검 시 확인. `section.verse` 가정이 안 통하는 페이지면 fallback으로 H4 자체에 flash 적용 유지.)

## 작업 흐름

PR #12로 이미 main에 squash-merge된 상태. main 베이스로 `fix/sidecard-page-occur-highlight` 신규 브랜치 생성.

### 1단계 — 점검 (사용자 승인 대기)

- 현재 브랜치 상태 확인: `git branch --show-current`, `git log --oneline -5`
- main이 최신인지 확인 (`git fetch origin && git log origin/main..main`)
- `flashWikilinksInVerse` 본문이 위 진단과 동일한지 SideCard.svelte 직접 확인
- `[chap].astro` (천지개벽경) 외 동곡비서·화은당실기 페이지의 anchor DOM 패턴 확인 — `section.verse` wrapper가 일관되게 쓰이는지
- `jumpAndFlash` 동반 수정 필요/불필요 판단
- 결과 보고 후 **사용자 "진행" 답할 때까지 대기**

### 2단계 — 자동 (승인 후 일임)

- SideCard.svelte `flashWikilinksInVerse` 수정 (H4 → `closest("section.verse")`)
- 1단계에서 `jumpAndFlash`도 동반 수정 결정 시 함께 적용
- `pnpm dev`로 dev 서버 띄워 실제 동작 확인:
  - `/library/cheonjigaebyeokgyeong/2/5/` 페이지 진입
  - 자료 탭 → 용어 → `조화선경` 카드 열기
  - "이 페이지에서 등장" → `^2-5-8` 클릭
  - 절 안 `조화선경` wikilink가 1.5초 outline+배경 하이라이트되는지 확인
  - 다른 카드(`강증산` 인물 카드 등)에서도 같은 동작 확인
- `pnpm build` 통과 확인
- `git add` 명시적 파일만, commit, push, `gh pr create` 또는 기존 PR에 추가 commit

### 3단계 — 머지 (사용자 직접)

PR URL 알림 후 **사용자가 GitHub UI에서 직접 머지**. `gh pr merge` 자동 실행 ✗.

## 승인 포인트 — 총 2회

1. 1단계 점검 결과 후 사용자 "진행" 답할 때까지 대기 (jumpAndFlash 동반 수정 여부 포함 확인)
2. PR 생성 후 머지 직전 (사용자가 GitHub UI에서 직접 머지)

## 중간 알림 — Discord (#jsbooks-progress 채널)

- 1단계 점검 결과 직후: `~/.claude/hooks/notify-discord.sh progress "점검 완료, 진행 대기 (jumpAndFlash 동반수정: 필요/불필요)"`
- 핵심 수정+dev 검증 완료: `~/.claude/hooks/notify-discord.sh progress "수정 적용, dev 검증 OK"`
- PR 생성: `~/.claude/hooks/notify-discord.sh action "PR #XX 생성: <URL>"`
- 오류/멈춤: `~/.claude/hooks/notify-discord.sh error "<요약>"`

notify-discord.sh는 cwd 기반 git root basename → `DISCORD_WEBHOOK_JSBOOKS` 자동 선택. action·error는 사용자 ID 멘션 포함 → 모바일 푸시. notify-slack.sh는 백업으로 남아있지만 사용 ✗.

## 안전·범위

- 수정 범위는 SideCard.svelte `flashWikilinksInVerse` (+ 결정 시 Base.astro `jumpAndFlash`). 그 외 리팩토링·정리·근처 코드 손대지 말 것.
- `data-card-kind`/`data-card-slug` 부여 로직(wikilink.ts)은 정상이므로 손대지 말 것.
- `target-flash` CSS도 정상이므로 손대지 말 것.
- 운영 배포(`wrangler`, `--remote` 등) 자동 실행 ✗.
