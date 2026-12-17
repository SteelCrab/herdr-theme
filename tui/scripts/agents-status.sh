#!/bin/sh
# herdr 탭 바 오른쪽에 에이전트 상태 요약을 출력한다.
# 예: "× 1 입력 필요  ◐ 3 작업 중  ✓ 2 완료"
# 출력이 비면 herdr가 이 항목을 숨긴다.

HERDR="${HERDR_BIN_PATH:-herdr}"
JQ=/usr/bin/jq
[ -x "$JQ" ] || JQ=jq

"$HERDR" agent list 2>/dev/null | "$JQ" -r '
  [.result.agents[]?.agent_status] as $s
  | def n(x): [$s[] | select(. == x)] | length;
  [ (if n("blocked") > 0 then "× \(n("blocked")) 입력 필요" else empty end),
    (if n("working") > 0 then "◐ \(n("working")) 작업 중"   else empty end),
    (if n("done")    > 0 then "✓ \(n("done")) 완료"         else empty end) ]
  | join("  ")
'
