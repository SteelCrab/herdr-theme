#!/usr/bin/env python3
"""Lavender Dusk — Agent Board.

herdr 팝업에서 실행하는 에이전트 대시보드.
- 왼쪽: 모든 에이전트 카드 (입력 필요 → 완료 → 작업 중 → 대기 순서)
- 오른쪽: 고른 에이전트 화면의 실시간 미리보기
Enter 를 누르면 고른 에이전트로 이동한다.
터미널의 밝은/어두운 모드를 물어서 색을 고르고, 열려 있는 동안 모드가 바뀌면 따라간다.
표준 라이브러리만 사용한다 (Python 3.9+).
"""
import json
import os
import re
import select
import shutil
import signal
import subprocess
import sys
import termios
import time
import tty
import unicodedata

HERDR = os.environ.get("HERDR_BIN_PATH") or "herdr"
STATE_DIR = os.environ.get("HERDR_PLUGIN_STATE_DIR", "")
LIST_REFRESH = 2.0
PREVIEW_REFRESH = 1.0
WIDE_MIN_COLS = 110          # 이보다 넓으면 목록 + 미리보기, 좁으면 카드 격자
CARD_H = 7


# ── 팔레트 ──────────────────────────────────────────────────────
# config.toml 의 [theme.custom.dark] / [theme.custom.light] 와 같은 계열의 값.
PALETTES = {
    # Lavender Dusk — 어두운 배경(Ghostty 기본 #282c34)
    "dark": {
        "lav": "#c8a8f0", "text": "#e6e9f2", "sub": "#aeb6c6",
        "ov1": "#8a93a6", "ov0": "#646d80", "surf": "#3d4558",
        "green": "#9fdfb0", "yellow": "#f2d38c", "red": "#f48ba0", "teal": "#7ed8cc",
        "sel_bg": "#2b3040",
    },
    # Lavender Dawn — 밝은 배경(GitHub Light Default #ffffff)
    "light": {
        "lav": "#8250df", "text": "#1f2328", "sub": "#4f4a62",
        "ov1": "#6e6882", "ov0": "#a8a2ba", "surf": "#e1dcea",
        "green": "#1a7f37", "yellow": "#9a6700", "red": "#cf222e", "teal": "#1b7c83",
        "sel_bg": "#f3eefb",
    },
}


def fg(h):
    h = h.lstrip("#")
    return "\033[38;2;%d;%d;%dm" % (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def bg(h):
    h = h.lstrip("#")
    return "\033[48;2;%d;%d;%dm" % (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


RST, BOLD = "\033[0m", "\033[1m"


def use_palette(mode):
    """mode("dark" 또는 "light")의 색을 그리기 함수들이 쓰는 전역 값에 넣는다."""
    global LAV, TEXT, SUB, OV1, OV0, SURF, GREEN, YELLOW, RED, TEAL, SEL_BG, STATES
    p = PALETTES[mode]
    LAV, TEXT, SUB = fg(p["lav"]), fg(p["text"]), fg(p["sub"])
    OV1, OV0, SURF = fg(p["ov1"]), fg(p["ov0"]), fg(p["surf"])
    GREEN, YELLOW, RED, TEAL = fg(p["green"]), fg(p["yellow"]), fg(p["red"]), fg(p["teal"])
    SEL_BG = bg(p["sel_bg"])
    STATES = {
        # 상태: (기호, 색, 표시 이름, 정렬 순서)
        "blocked": ("×", RED, "입력 필요", 0),
        "done":    ("✓", GREEN, "완료", 1),
        "working": ("◐", YELLOW, "작업 중", 2),
        "idle":    ("·", OV1, "대기", 3),
        "unknown": ("?", OV1, "알 수 없음", 4),
    }


use_palette("dark")


# ── 글자 폭 (한글은 2칸) ────────────────────────────────────────
def cwidth(ch):
    if unicodedata.combining(ch):
        return 0
    return 2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1


def swidth(s):
    return sum(cwidth(c) for c in s)


def fit(s, width):
    """s 를 width 칸에 맞춘다. 넘치면 … 로 자르고, 모자라면 공백으로 채운다."""
    if width <= 0:
        return ""
    if swidth(s) <= width:
        return s + " " * (width - swidth(s))
    out, w = "", 0
    for c in s:
        if w + cwidth(c) > width - 1:
            break
        out += c
        w += cwidth(c)
    return out + "…" + " " * (width - w - 1)


def wrap(s, width, n):
    """s 를 width 칸 기준으로 최대 n 줄로 나눈다. 마지막 줄이 넘치면 … 로 자른다."""
    out, rest = [], s
    while rest and len(out) < n:
        if len(out) == n - 1:
            out.append(fit(rest, width).rstrip())
            break
        cur, w, cut = "", 0, len(rest)
        for i, c in enumerate(rest):
            if w + cwidth(c) > width:
                cut = i
                break
            cur += c
            w += cwidth(c)
        out.append(cur)
        rest = rest[cut:]
    return out + [""] * (n - len(out))


ANSI_TOKEN = re.compile(r"\x1b\[[0-9;:?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b.|.", re.S)


def ansi_fit(line, width):
    """색상 코드를 유지하면서 화면 폭 기준으로 자르고 채운다."""
    out, w = [], 0
    for tok in ANSI_TOKEN.findall(line):
        if tok.startswith("\x1b"):
            if tok.startswith("\x1b[") and tok.endswith("m"):
                out.append(tok)          # 색상(SGR)만 남긴다
            continue
        if tok == "\t":
            tok = " "
        if tok in "\r\n" or ord(tok) < 32:
            continue
        cw = cwidth(tok)
        if w + cw > width:
            break
        out.append(tok)
        w += cw
    return "".join(out) + RST + " " * (width - w)


# ── 데이터 ──────────────────────────────────────────────────────
def herdr_json(*args):
    try:
        out = subprocess.run([HERDR, *args], capture_output=True, text=True, timeout=3).stdout
        return json.loads(out).get("result", {})
    except Exception:
        return {}


_branch_cache = {}


def git_branch(cwd):
    now = time.time()
    hit = _branch_cache.get(cwd)
    if hit and now - hit[1] < 10:
        return hit[0]
    try:
        b = subprocess.run(["git", "-C", cwd, "branch", "--show-current"],
                           capture_output=True, text=True, timeout=1).stdout.strip()
    except Exception:
        b = ""
    _branch_cache[cwd] = (b, now)
    return b


def load_since():
    if not STATE_DIR:
        return {}
    try:
        with open(os.path.join(STATE_DIR, "since.json")) as f:
            return json.load(f)
    except Exception:
        return {}


def load_agents():
    agents = herdr_json("agent", "list").get("agents", [])
    wss = {w["workspace_id"]: w.get("label", w["workspace_id"])
           for w in herdr_json("workspace", "list").get("workspaces", [])}
    tabs = {t["tab_id"]: t.get("label", "") for t in herdr_json("tab", "list").get("tabs", [])}
    since = load_since()
    cards = []
    for a in agents:
        st = a.get("agent_status", "unknown")
        if st not in STATES:
            st = "unknown"
        cwd = a.get("foreground_cwd") or a.get("cwd") or ""
        tab = tabs.get(a.get("tab_id"), "")
        if tab.isdigit():
            tab = ""             # 이름을 짓지 않은 탭("1", "2" …)은 정보가 없어서 숨긴다
        cards.append({
            "pane": a["pane_id"],
            "state": st,
            "agent": a.get("name") or a.get("agent") or "agent",
            "workspace": wss.get(a.get("workspace_id"), a.get("workspace_id", "")),
            "tab": tab,
            "title": a.get("terminal_title_stripped") or a.get("terminal_title") or "",
            "branch": git_branch(cwd) if cwd else "",
            "since": since.get(a.get("terminal_id", ""), {}).get("at", ""),
        })
    cards.sort(key=lambda c: (STATES[c["state"]][3], c["workspace"], c["pane"]))
    return cards


def load_preview(pane):
    try:
        out = subprocess.run([HERDR, "pane", "read", pane, "--source", "visible", "--format", "ansi"],
                             capture_output=True, text=True, timeout=3).stdout
    except Exception:
        return []
    lines = out.replace("\r\n", "\n").split("\n")
    plain = [ANSI_TOKEN.sub(lambda m: "" if m.group(0).startswith("\x1b") else m.group(0), ln) for ln in lines]
    while lines and not plain[-1].strip():
        lines.pop()
        plain.pop()
    return lines


# ── 그리기 ──────────────────────────────────────────────────────
def draw_card(c, width, selected):
    icon, color, label, _ = STATES[c["state"]]
    inner = width - 4
    border = LAV if selected else OV0
    bgc = SEL_BG if selected else ""

    # 윗줄: ╭─ ◐ web-app ─────── 작업 중 ─╮
    # 고정 폭: "╭─ "(3) + 기호(1) + " "(1) + 이름 + " "(1) + 채움 + " "(1) + 상태 + " ─╮"(3)
    ws = c["workspace"]
    fill = width - 10 - swidth(ws) - swidth(label)
    if fill < 1:
        ws = fit(ws, max(1, width - 11 - swidth(label))).rstrip()
        fill = max(1, width - 10 - swidth(ws) - swidth(label))
    lines = [border + "╭─ " + color + icon + " " + BOLD + TEXT + ws + RST + " "
             + border + "─" * fill + " " + color + label + RST + border + " ─╮" + RST]

    def row(segs):
        body = "".join(col + txt for col, txt in segs)
        return border + "│" + bgc + " " + body + " " + RST + border + "│" + RST

    tcol = TEXT if c["title"] else OV0
    for t in wrap(c["title"] or "(작업 제목 없음)", inner, 2):
        lines.append(row([(tcol, fit(t, inner))]))
    lines.append(row([("", " " * inner)]))
    meta = " · ".join(x for x in [c["agent"], c["tab"]] if x)
    br = ""
    if c["branch"]:
        br = fit("⎇ " + c["branch"], min(swidth("⎇ " + c["branch"]), inner // 2)).rstrip()
    lines.append(row([(LAV, fit(meta, inner - swidth(br))), (TEAL, br)]))
    since = ("%s %s부터" % (label, c["since"])) if c["since"] else ""
    lines.append(row([(OV1, fit(since, inner))]))
    lines.append(border + "╰" + "─" * (width - 2) + "╯" + RST)
    assert len(lines) == CARD_H
    return lines


def draw_preview(card, lines, width, height):
    """오른쪽 미리보기 상자. width x height 칸."""
    inner_w, inner_h = width - 4, height - 2
    if card:
        icon, color, label, _ = STATES[card["state"]]
        head = " 미리보기 · %s · %s " % (card["workspace"], card["agent"])
    else:
        head, color = " 미리보기 ", OV1
    head = fit(head, min(swidth(head), width - 6)).rstrip() + " "
    top = OV0 + "╭─" + LAV + head + RST + OV0 + "─" * max(0, width - 3 - swidth(head)) + "╮" + RST
    # 화면 내용이 상자보다 길면 아래쪽(최근 내용)을 보여 준다.
    body = lines[-inner_h:] if lines else []
    out = [top]
    for i in range(inner_h):
        src = body[i] if i < len(body) else ""
        out.append(OV0 + "│ " + RST + ansi_fit(src, inner_w) + OV0 + " │" + RST)
    out.append(OV0 + "╰" + "─" * (width - 2) + "╯" + RST)
    return out


def layout(cols, rows):
    """화면 크기에 맞는 배치를 정한다."""
    body_h = max(CARD_H, rows - 6)
    if cols >= WIDE_MIN_COLS:
        list_w = max(38, min(48, int(cols * 0.34)))
        return {"mode": "wide", "ncols": 1, "card_w": list_w, "vis": max(1, body_h // CARD_H),
                "body_h": body_h, "prev_w": cols - list_w - 4}
    ncols = max(1, min(4, (cols - 2) // 40))
    return {"mode": "grid", "ncols": ncols, "card_w": (cols - 2 - (ncols - 1) * 2) // ncols,
            "vis": max(1, body_h // CARD_H), "body_h": body_h}


def render(cards, sel, scroll, cols, rows, preview):
    L = layout(cols, rows)
    out = [""]
    counts = {}
    for c in cards:
        counts[c["state"]] = counts.get(c["state"], 0) + 1
    shown = [s for s in ("blocked", "working", "done", "idle") if counts.get(s)]
    summary = "   ".join("%s%s %d %s%s" % (STATES[s][1], STATES[s][0], counts[s], STATES[s][2], RST)
                         for s in shown)
    summary_plain = "   ".join("%s %d %s" % (STATES[s][0], counts[s], STATES[s][2]) for s in shown)
    title_plain = " ◆ AGENT BOARD   에이전트 %d개" % len(cards)
    title = LAV + BOLD + " ◆ AGENT BOARD" + RST + OV1 + "   에이전트 %d개" % len(cards) + RST
    out.append(title + " " * max(1, cols - swidth(title_plain) - swidth(summary_plain) - 2) + summary)
    out.append(" " + SURF + "─" * (cols - 2) + RST)
    out.append("")

    body = []
    if not cards:
        msg = "실행 중인 에이전트가 없습니다"
        body = [""] * max(0, L["body_h"] // 2 - 1) + [" " * max(0, (cols - swidth(msg)) // 2) + OV1 + msg + RST]
    else:
        nrows = (len(cards) + L["ncols"] - 1) // L["ncols"]
        for r in range(scroll, min(nrows, scroll + L["vis"])):
            row_cards = cards[r * L["ncols"]:(r + 1) * L["ncols"]]
            drawn = [draw_card(c, L["card_w"], (r * L["ncols"] + i) == sel) for i, c in enumerate(row_cards)]
            for ln in range(CARD_H):
                body.append(" " + "  ".join(d[ln] for d in drawn))
        if nrows > L["vis"]:
            more = OV0 + "  %d / %d" % (min(nrows, scroll + L["vis"]), nrows) + RST
            body.append(more)
        if L["mode"] == "wide":
            sel_card = cards[sel] if sel < len(cards) else None
            prev = draw_preview(sel_card, preview, L["prev_w"], L["body_h"])
            left_blank = " " * (L["card_w"] + 1)
            merged = []
            for i in range(L["body_h"]):
                left = body[i] if i < len(body) else ""
                if i < len(body):
                    # 카드 줄은 폭이 card_w+1 로 고정이다. "n / m" 줄만 채워 준다.
                    if left.startswith(OV0):
                        left = left + " " * max(0, L["card_w"] + 1 - swidth(re.sub(r"\x1b\[[0-9;]*m", "", left)))
                else:
                    left = left_blank
                merged.append(left + "  " + prev[i])
            body = merged
    out += body

    while len(out) < rows - 1:
        out.append("")
    out = out[:rows - 1]
    keys = [("↑↓", "선택"), ("enter", "이동"), ("r", "새로고침"), ("q", "닫기")]
    foot = "   ".join(LAV + k + RST + " " + OV1 + v + RST for k, v in keys)
    clock = time.strftime("%H:%M:%S")
    fw = swidth("   ".join(k + " " + v for k, v in keys))
    out.append(" " + foot + " " * max(1, cols - fw - swidth(clock) - 4) + OV0 + clock + RST)
    return "\033[H" + "\n".join(ln + "\033[K" for ln in out) + "\033[J\033[H"


# ── 입력 ────────────────────────────────────────────────────────
# 키 입력과 터미널 응답이 같은 stdin 으로 섞여 들어온다.
# herdr 는 패널 안 프로그램의 질의에 연결된 터미널(Ghostty)의 값으로 답한다.
#   ESC[?996n  → ESC[?997;1n (어두움) / ESC[?997;2n (밝음)
#   ESC]11;?   → ESC]11;rgb:RRRR/GGGG/BBBB (배경색)
# 모드 2031 을 켜 두면 모드가 바뀔 때 ESC[?997;Nn 알림도 받는다.
QUERY_SCHEME = "\033[?996n"
QUERY_BG = "\033]11;?\033\\"

SEQ = re.compile(
    rb"\x1b\[\?997;([12])n"                                                      # 색 구성
    rb"|\x1b\]11;rgb:([0-9a-fA-F]+)/([0-9a-fA-F]+)/([0-9a-fA-F]+)(?:\x07|\x1b\\)"  # 배경색
    rb"|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)"                                     # 다른 OSC
    rb"|\x1b\[[0-9;?]*[ -/]*[@-~]"                                               # CSI
    rb"|\x1bO[@-~]")                                                             # SS3
ARROWS = {b"A": "up", b"B": "down", b"C": "right", b"D": "left"}


def bg_mode(r, g, b):
    """OSC 11 의 rgb 값(성분마다 1~4자리 hex)으로 밝은 배경인지 판단한다."""
    def level(h):
        return int(h, 16) / (16 ** len(h) - 1)
    lum = 0.2126 * level(r) + 0.7152 * level(g) + 0.0722 * level(b)
    return "light" if lum >= 0.5 else "dark"


def parse_input(buf):
    """읽은 바이트를 이벤트 목록으로 바꾼다.

    이벤트: ("key", 이름) | ("scheme", "dark"|"light") | ("bg", "dark"|"light")
    """
    events, i = [], 0
    while i < len(buf):
        if buf[i] != 0x1b:
            j = i + 1
            while j < len(buf) and 0x80 <= buf[j] < 0xc0:   # UTF-8 이어지는 바이트
                j += 1
            ch = buf[i:j].decode(errors="ignore")
            events.append(("key", "enter" if ch in ("\r", "\n") else ch))
            i = j
            continue
        m = SEQ.match(buf, i)
        if not m:
            # 시퀀스가 아니면 Esc 키다. 끝이 잘린 시퀀스는 버린다.
            if i + 1 < len(buf) and buf[i + 1:i + 2] in (b"[", b"]", b"O"):
                break
            events.append(("key", "esc"))
            i += 1
            continue
        if m.group(1):
            events.append(("scheme", "dark" if m.group(1) == b"1" else "light"))
        elif m.group(2):
            events.append(("bg", bg_mode(m.group(2), m.group(3), m.group(4))))
        elif m.group(0)[-1:] in ARROWS and m.group(0)[1:2] in (b"[", b"O"):
            events.append(("key", ARROWS[m.group(0)[-1:]]))
        i = m.end()
    return events


def read_events(timeout):
    fd = sys.stdin.fileno()
    r, _, _ = select.select([fd], [], [], timeout)
    if not r:
        return []
    buf = os.read(fd, 4096)
    if not buf:
        return [("key", "eof")]  # 패널이 닫혀 입력이 끊겼다
    # 시퀀스가 나뉘어 올 수 있다. 입력이 멈출 때까지 잠깐 더 읽는다.
    while select.select([fd], [], [], 0.02)[0]:
        chunk = os.read(fd, 4096)
        if not chunk:
            break
        buf += chunk
    return parse_input(buf)


class Appearance:
    """터미널 모드. herdr 도 색 구성 응답을 먼저 따르므로 같은 순서로 정한다."""

    def __init__(self):
        self.scheme = None       # 색 구성 응답 (모드 2031)
        self.bg = None           # 배경색 밝기 (응답이 없는 터미널용)

    @property
    def mode(self):
        return self.scheme or self.bg or "dark"


def focus_agent(pane):
    # 팝업이 닫힌 뒤에 포커스를 옮긴다.
    subprocess.Popen(["sh", "-c", 'sleep 0.2; "$0" agent focus "$1" >/dev/null 2>&1', HERDR, pane],
                     start_new_session=True, stdin=subprocess.DEVNULL,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def take_keys(events, look):
    """모드 이벤트는 look 에 반영하고, 키 이름만 모아서 돌려준다."""
    keys = []
    for kind, val in events:
        if kind == "scheme":
            look.scheme = val
        elif kind == "bg":
            look.bg = val
        else:
            keys.append(val)
    return keys


def main():
    fd = sys.stdin.fileno()
    old = termios.tcgetattr(fd)
    signal.signal(signal.SIGWINCH, lambda *_: None)
    look = Appearance()
    try:
        # 먼저 cbreak 로 바꾼다. 그래야 터미널 응답이 화면에 찍히지 않고 바로 읽힌다.
        tty.setcbreak(fd)
        # 대체 화면, 커서 숨김, 모드 변경 알림(2031) 켜기, 모드와 배경색 묻기
        sys.stdout.write("\033[?1049h\033[?25l\033[?2031h" + QUERY_SCHEME + QUERY_BG)
        sys.stdout.flush()
        # 첫 화면부터 맞는 색으로 그리도록 응답을 잠깐 기다린다.
        keys = []
        deadline = time.time() + 0.3
        while look.scheme is None and time.time() < deadline:
            keys += take_keys(read_events(0.05), look)
        mode = look.mode
        use_palette(mode)

        cards, sel, scroll = [], 0, 0
        last_list = last_prev = 0.0
        preview, preview_pane = [], None
        while True:
            now = time.time()
            if now - last_list >= LIST_REFRESH:
                prev = cards[sel]["pane"] if cards and sel < len(cards) else None
                cards = load_agents()
                if prev:
                    sel = next((i for i, c in enumerate(cards) if c["pane"] == prev), sel)
                last_list = now
                # 모드 변경 알림을 못 받는 경우에 대비해 모드를 다시 묻는다.
                sys.stdout.write(QUERY_SCHEME)
            sel = max(0, min(sel, len(cards) - 1)) if cards else 0

            size = shutil.get_terminal_size((100, 30))
            cols, rows = size.columns, size.lines
            L = layout(cols, rows)
            if L["mode"] == "wide" and cards:
                pane = cards[sel]["pane"]
                if pane != preview_pane or now - last_prev >= PREVIEW_REFRESH:
                    preview, preview_pane, last_prev = load_preview(pane), pane, now
            row = sel // L["ncols"]
            if row < scroll:
                scroll = row
            elif row >= scroll + L["vis"]:
                scroll = row - L["vis"] + 1

            sys.stdout.write(render(cards, sel, scroll, cols, rows, preview))
            sys.stdout.flush()

            keys += take_keys(read_events(0.3), look)
            if look.mode != mode:
                mode = look.mode
                use_palette(mode)

            step = 1 if L["mode"] == "wide" else L["ncols"]
            for key in keys:
                if key in ("q", "esc", "eof"):
                    return
                if key in ("right", "l"):
                    sel += 1
                elif key in ("left", "h"):
                    sel -= 1
                elif key in ("down", "j"):
                    sel += step
                elif key in ("up", "k"):
                    sel -= step
                elif key == "r":
                    last_list = last_prev = 0.0
                elif key == "enter" and cards:
                    focus_agent(cards[sel]["pane"])
                    return
                if cards:
                    sel = max(0, min(sel, len(cards) - 1))
            keys = []
    finally:
        termios.tcsetattr(fd, termios.TCSADRAIN, old)
        sys.stdout.write("\033[?2031l\033[?25h\033[?1049l")
        sys.stdout.flush()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
