# 푸터 카피라이트 영역에 연락처 이메일 + 클립보드 복사 + 스낵바

## 배경

현 푸터 ([src/layouts/Base.astro:106-108](src/layouts/Base.astro#L106-L108)):

```astro
<footer>
  <small>증산계열 경전 도서관 · 누구나 무료로 사용, 후원으로 운영합니다</small>
</footer>
```

스타일 ([src/layouts/Base.astro:651-658](src/layouts/Base.astro#L651-L658)):

```css
footer {
  max-width: 820px;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 2rem;
  color: var(--muted);
  text-align: center;
  font-size: 0.85rem;
}
```

요구사항:
1. 푸터 중앙에 `hello@jsbooks.wiki` 이메일을 **눈에 잘 띄게** 추가
2. 클릭 시 클립보드에 복사
3. "메일 주소가 복사되었습니다." 스낵바 표시 (success 톤)

## 작업

### 신규 컴포넌트: src/components/FooterContact.svelte

자족적인 Svelte 5 컴포넌트(svelte runes 사용). 이메일 버튼 + 인라인 스낵바를 한 파일에 담음. 사이트 공개 영역에 admin-snackbar 모듈을 끌어들이지 않기 위해 별도로 작성.

```svelte
<script lang="ts">
  const EMAIL = "hello@jsbooks.wiki";

  let visible = $state(false);
  let timer: number | undefined;

  async function copy() {
    try {
      await navigator.clipboard.writeText(EMAIL);
    } catch {
      // 구형 브라우저 fallback — execCommand는 deprecated이지만 비-https 환경 등에서 유일한 옵션
      const ta = document.createElement("textarea");
      ta.value = EMAIL;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch {}
      document.body.removeChild(ta);
    }
    visible = true;
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(() => (visible = false), 2400);
  }
</script>

<button type="button" class="email" onclick={copy} aria-label={`${EMAIL} 클립보드로 복사`}>
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
  <span>{EMAIL}</span>
</button>

{#if visible}
  <div class="toast" role="status" aria-live="polite">메일 주소가 복사되었습니다.</div>
{/if}

<style>
  .email {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    margin-top: 0.5rem;
    padding: 0.45rem 0.9rem;
    background: var(--color-primary-bg, #fbf3f1);
    color: var(--color-primary, #a8352a);
    border: 1px solid var(--color-primary, #a8352a);
    border-radius: 999px;
    font-size: 0.92rem;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s ease, transform 0.05s ease;
    font-family: inherit;
  }
  .email:hover { background: var(--color-primary, #a8352a); color: #fff; }
  .email:active { transform: translateY(1px); }

  .toast {
    position: fixed;
    left: 50%;
    bottom: 1.5rem;
    transform: translateX(-50%);
    z-index: 200;
    padding: 0.7rem 1.1rem;
    background: #14532d;
    color: #f0fdf4;
    border-radius: 8px;
    font-size: 0.9rem;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
    animation: toast-in 0.18s ease;
  }
  @keyframes toast-in {
    from { opacity: 0; transform: translate(-50%, 8px); }
    to   { opacity: 1; transform: translate(-50%, 0); }
  }
</style>
```

### Base.astro 수정

[src/layouts/Base.astro:106-108](src/layouts/Base.astro#L106-L108):

```astro
---
// 기존 import들 아래에 추가
import FooterContact from "../components/FooterContact.svelte";
---
...
<footer>
  <small>증산계열 경전 도서관 · 누구나 무료로 사용, 후원으로 운영합니다</small>
  <div class="footer-contact"><FooterContact client:load /></div>
</footer>
```

스타일 보강 ([src/layouts/Base.astro:651-658](src/layouts/Base.astro#L651-L658)의 footer 블록 아래에):

```css
footer .footer-contact {
  margin-top: 0.6rem;
  display: flex;
  justify-content: center;
}
```

(`text-align: center`만으로도 인라인 요소는 가운데 정렬되지만, button을 flex로 명시해 future-proof.)

## 작업 흐름

main 베이스로 신규 브랜치 `feat/footer-contact-email`.

### 1단계 — 점검 (사용자 승인 대기)

- `git fetch origin && git log origin/main..main` — 동기화 확인
- 다음 진단이 현재 main과 일치하는지 확인:
  - Base.astro line 106-108 footer 구조
  - Base.astro line 651-658 footer 스타일
  - src/components/FooterContact.svelte 미존재
- Astro + Svelte 5 runes(`$state`) 사용 가능한지 (다른 컴포넌트들이 이미 쓰고 있음 — admin/Snackbar.svelte 등에서 확인)
- 결과 보고 후 **사용자 "진행" 답할 때까지 대기**

### 2단계 — 자동 (승인 후 일임)

- src/components/FooterContact.svelte 신규 작성
- Base.astro footer 영역에 FooterContact 마운트 + .footer-contact 스타일 추가
- `pnpm dev`로 dev 서버 띄워 실제 검증:
  - 임의 페이지 진입(홈, /library/cheonjigaebyeokgyeong/1/1/, /archive/places/객망리/)
  - 푸터에 "증산계열 경전 도서관…" 줄 아래 중앙에 `hello@jsbooks.wiki` 캡슐 버튼 노출
  - 버튼 hover 시 색반전 확인
  - 클릭 시 클립보드에 이메일 복사되는지 (다른 곳에 paste해서 확인)
  - "메일 주소가 복사되었습니다." 토스트가 화면 하단 중앙에 나타나고 ~2.4초 후 사라지는지
  - 연속 클릭 시 토스트 타이머가 리셋되는지
  - 모바일 viewport(360px)에서 버튼 깨짐 없는지
- `pnpm build` 통과 확인
- `git add` 명시적 파일만 (src/components/FooterContact.svelte, src/layouts/Base.astro)
- commit, push, `gh pr create`

commit message:

```
feat(footer): 연락처 이메일 캡슐 + 클릭→클립보드 복사 + 스낵바

--public 푸터에 연락처 이메일(hello@jsbooks.wiki) 추가
```

### 3단계 — 머지 (사용자 직접)

PR URL 알림 후 **사용자가 GitHub UI에서 직접 머지**. `gh pr merge` 자동 실행 ✗.

## 안전·범위

- 수정 범위는 신규 FooterContact.svelte 1건 + Base.astro footer 영역 6줄 추가.
- Base.astro의 다른 영역(헤더, 사이드바, SideCard, 본문 레이아웃) 손대지 말 것.
- admin-snackbar.ts / admin/Snackbar.svelte 재사용 ✗ — 공개 사이트에 admin 모듈 끌어들이지 말 것.
- 다음 미커밋 파일은 사용자/타 dispatch 작업이므로 손대지 말 것:
  - `M content/people/강증산.md`
  - `?? content/_data/connective-merge-review-queue.md`
  - `?? content/places/목천포.md`, `?? content/places/종남산.md` (별도 dispatch `changelog-places-search`에서 처리 중)
- 운영 배포 자동 실행 ✗.

## 승인 포인트 — 총 2회

1. 1단계 점검 결과 후 사용자 "진행" 답할 때까지 대기
2. PR 생성 후 머지 직전 (사용자가 GitHub UI에서 직접 머지)

## 중간 알림 — Discord (#jsbooks-progress 채널)

- 1단계 점검 결과 직후: `~/.claude/hooks/notify-discord.sh progress "점검 완료, 진행 대기 (footer email)"`
- 핵심 수정+dev 검증 완료: `~/.claude/hooks/notify-discord.sh progress "footer email 적용, 클립보드/토스트 검증 OK"`
- PR 생성: `~/.claude/hooks/notify-discord.sh action "PR #XX 생성: <URL>"`
- 오류/멈춤: `~/.claude/hooks/notify-discord.sh error "<요약>"`
