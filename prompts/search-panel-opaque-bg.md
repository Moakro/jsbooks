# 검색 패널 배경 완전 불투명화 (translucency artifact 제거)

## 배경

직전 PR #14에서 `.search-panel`의 `z-index`를 50→100으로 올려 stacking 자체는 정상화됐으나, 사용자 시야에서는 여전히 패널 뒤의 Changelog 헤더(특히 "최근 0건" 메타)가 비쳐 보임. 원인은 z-index가 아니라 패널 배경의 8% 투명도:

[src/components/SearchBox.svelte:417](src/components/SearchBox.svelte#L417) 근방:

```css
.search-panel {
  ...
  background: rgba(22, 20, 18, 0.92);   /* 또는 #161412eb */
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  ...
}
```

92% 불투명 + 6px blur 조합이 Chrome/Firefox 등에서 뒤 텍스트를 충분히 가리지 못하는 경우가 있음. 사용자 인식상 "Changelog 타이틀바가 검색 패널을 덮고 있다"고 느낌. 시크릿 창에서도 동일 → 캐시 아님, 진짜 CSS 문제.

## 수정

`.search-panel`의 `background`를 완전 불투명으로:

```css
.search-panel {
  ...
  background: rgb(22, 20, 18);   /* 100% 불투명 */
  /* backdrop-filter 줄 유지해도 무방. 100% 불투명이면 backdrop-filter는 효과 없음(보이는 게 없으니까)이라 제거해도 OK. 단 모바일 미디어 쿼리 등 다른 곳에 backdrop-filter 의존 룰이 있으면 그건 유지. */
  ...
}
```

선호: `background: #161412;` (헥스 6자리 = 100% 불투명, 8자리 alpha 없음).

`backdrop-filter`/`-webkit-backdrop-filter` 두 줄은 그대로 두고 background만 바꾸는 게 최소 변경. backdrop-filter는 완전 불투명 배경에선 시각적 효과가 없지만 CSS 자체엔 무해.

## 작업 흐름

main 베이스로 `fix/search-panel-opaque-bg` 브랜치.

### 1단계 — 점검 (사용자 승인 대기)

- `git fetch origin && git status` 확인
- src/components/SearchBox.svelte의 현재 `.search-panel` background 값이 위 진단과 일치하는지 확인
- 모바일 미디어쿼리 등에서 다른 search-panel background override가 있는지 확인 (있으면 함께 손볼지 판단)
- 결과 보고 후 **사용자 "진행" 답할 때까지 대기**

### 2단계 — 자동

- SearchBox.svelte 한 줄 수정: background를 `#161412` 또는 `rgb(22, 20, 18)` 으로
- `pnpm dev` 후 검증:
  - 홈 진입 → 검색 버튼 → "목천포" 입력
  - 결과 패널 뒤로 Changelog의 "최근 0건" 등이 비쳐 보이지 않는지 확인 (완전 불투명)
  - 검색 결과 클릭 → 정상 동작 확인 (영향 없는지)
  - 모바일 viewport (360px)에서도 패널 자체 가시성 OK인지 확인
- `pnpm build` 통과
- `git add src/components/SearchBox.svelte`만 stage
- commit (--public 토큰 불필요 — UI 미세 조정), push, `gh pr create`

### 3단계 — 머지 (사용자 직접)

PR URL 알림 후 사용자가 GitHub UI에서 머지.

## 안전·범위

- 단일 파일, 단일 속성 변경. 다른 영역 손대지 말 것.
- 다음 미커밋 파일은 손대지 말 것:
  - M content/people/강증산.md (사용자 작업)
- 운영 배포 자동 실행 ✗.

## 승인 포인트 — 총 2회

1. 1단계 점검 결과 후 사용자 "진행" 답할 때까지 대기
2. PR 생성 후 머지 직전 (사용자가 GitHub UI에서 직접 머지)

## 중간 알림 — Discord

- 1단계 점검 직후: `~/.claude/hooks/notify-discord.sh progress "점검 완료, 진행 대기 (search opaque bg)"`
- 핵심 수정+dev 검증 OK: `~/.claude/hooks/notify-discord.sh progress "search 패널 불투명화 적용, 검증 OK"`
- PR 생성: `~/.claude/hooks/notify-discord.sh action "PR #XX 생성: <URL>"`
- 오류: `~/.claude/hooks/notify-discord.sh error "<요약>"`
