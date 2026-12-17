#!/bin/sh
# Lavender Dusk — 개발 레이아웃.
# 지금 패널을 왼쪽 큰 패널(에이전트용)로 두고, 오른쪽에 shell / git 패널을 만든다.
#
#   ┌──────────────┬────────┐
#   │              │ shell  │
#   │    agent     ├────────┤
#   │              │  git   │
#   └──────────────┴────────┘
H="${HERDR_BIN_PATH:-herdr}"
JQ=/usr/bin/jq; [ -x "$JQ" ] || JQ=jq

P="$HERDR_PANE_ID"
[ -n "$P" ] || P=$("$H" pane current 2>/dev/null | "$JQ" -r '.result.pane.pane_id // empty')
[ -n "$P" ] || exit 1

CWD=$("$H" pane get "$P" | "$JQ" -r '.result.pane.foreground_cwd // .result.pane.cwd // empty')
[ -n "$CWD" ] || CWD="$HOME"

R=$("$H" pane split "$P" --direction right --ratio 0.62 --cwd "$CWD" --no-focus | "$JQ" -r '.result.pane.pane_id // empty')
[ -n "$R" ] || exit 1
B=$("$H" pane split "$R" --direction down --ratio 0.5 --cwd "$CWD" --no-focus | "$JQ" -r '.result.pane.pane_id // empty')

"$H" pane rename "$R" shell >/dev/null 2>&1
[ -n "$B" ] && "$H" pane rename "$B" git >/dev/null 2>&1

# git 저장소면 아래 패널에 상태와 최근 커밋을 보여 준다.
if [ -n "$B" ] && git -C "$CWD" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  "$H" pane run "$B" "git status -sb && git log --oneline --graph -8" >/dev/null 2>&1
fi
