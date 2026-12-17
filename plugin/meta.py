#!/usr/bin/env python3
"""Lavender Dusk — 사이드바 메타데이터 훅.

herdr 이벤트(startup, pane.agent_status_changed, workspace.focused)마다 실행된다.
- 워크스페이스: $changes — git 작업 트리의 변경 파일 수 (예: "±3")
- 에이전트 패널: $since — 지금 상태가 시작된 시각 (예: "11:32")
since 기록은 에이전트 보드(board.py)도 읽는다.
"""
import fcntl
import json
import os
import subprocess
import time

HERDR = os.environ.get("HERDR_BIN_PATH") or "herdr"
SOURCE = "lavender-dusk"
STATE_DIR = os.environ.get("HERDR_PLUGIN_STATE_DIR", "")
SINCE_FILE = os.path.join(STATE_DIR, "since.json") if STATE_DIR else ""


def herdr(*args):
    try:
        out = subprocess.run([HERDR, *args], capture_output=True, text=True, timeout=5).stdout
        return json.loads(out).get("result", {}) if out else {}
    except Exception:
        return {}


def find(obj, key):
    """중첩된 JSON 에서 key 의 첫 값을 찾는다."""
    if isinstance(obj, dict):
        if key in obj and isinstance(obj[key], (str, int)):
            return obj[key]
        for v in obj.values():
            r = find(v, key)
            if r is not None:
                return r
    elif isinstance(obj, list):
        for v in obj:
            r = find(v, key)
            if r is not None:
                return r
    return None


# ── 워크스페이스: 변경 파일 수 ───────────────────────────────────
def workspace_cwd(ws_id, panes):
    for p in panes:
        if p.get("workspace_id") == ws_id:
            return p.get("foreground_cwd") or p.get("cwd")
    return None


def git_changes(cwd):
    try:
        r = subprocess.run(["git", "-C", cwd, "status", "--porcelain"],
                           capture_output=True, text=True, timeout=3)
    except Exception:
        return 0
    if r.returncode != 0:
        return 0
    return len([ln for ln in r.stdout.splitlines() if ln.strip()])


def update_changes(ws_id, panes):
    cwd = workspace_cwd(ws_id, panes)
    n = git_changes(cwd) if cwd else 0
    if n > 0:
        herdr("workspace", "report-metadata", ws_id, "--source", SOURCE, "--token", "changes=±%d" % n)
    else:
        herdr("workspace", "report-metadata", ws_id, "--source", SOURCE, "--clear-token", "changes")


# ── 에이전트: 상태가 시작된 시각 ─────────────────────────────────
def load_since():
    try:
        with open(SINCE_FILE) as f:
            return json.load(f)
    except Exception:
        return {}


def save_since(data):
    """since.json 은 모든 herdr 세션이 함께 쓴다. 키는 세션마다 다른 terminal_id 다."""
    if not SINCE_FILE:
        return
    cutoff = time.time() - 2 * 24 * 3600
    data = {k: v for k, v in data.items() if v.get("ts", 0) >= cutoff}
    tmp = SINCE_FILE + ".tmp"
    with open(tmp, "w") as f:
        json.dump(data, f)
    os.replace(tmp, SINCE_FILE)


def mark_since(pane_id, term_id, state, since):
    now = time.strftime("%H:%M")
    since[term_id] = {"at": now, "state": state, "ts": time.time()}
    herdr("pane", "report-metadata", pane_id, "--source", SOURCE, "--token", "since=" + now)


def main():
    event = os.environ.get("HERDR_PLUGIN_EVENT", "")
    try:
        payload = json.loads(os.environ.get("HERDR_PLUGIN_EVENT_JSON") or "{}")
    except ValueError:
        payload = {}

    panes = herdr("pane", "list").get("panes", [])
    since = load_since()

    term_of = {p["pane_id"]: p.get("terminal_id", p["pane_id"]) for p in panes}

    if event == "startup":
        for ws in herdr("workspace", "list").get("workspaces", []):
            update_changes(ws["workspace_id"], panes)
        for a in herdr("agent", "list").get("agents", []):
            pid = a["pane_id"]
            tid = a.get("terminal_id") or term_of.get(pid, pid)
            st = a.get("agent_status", "unknown")
            if since.get(tid, {}).get("state") != st:
                mark_since(pid, tid, st, since)
            else:
                herdr("pane", "report-metadata", pid, "--source", SOURCE,
                      "--token", "since=" + since[tid]["at"])
        save_since(since)
        return

    pane_id = find(payload, "pane_id")
    ws_id = find(payload, "workspace_id")
    if pane_id and not ws_id:
        ws_id = next((p.get("workspace_id") for p in panes if p.get("pane_id") == pane_id), None)

    if event == "pane.agent_status_changed" and pane_id:
        tid = find(payload, "terminal_id") or term_of.get(pane_id, pane_id)
        state = find(payload, "agent_status") or find(payload, "status") or "unknown"
        if since.get(tid, {}).get("state") != state:
            mark_since(pane_id, tid, state, since)
            save_since(since)

    if ws_id:
        update_changes(ws_id, panes)


if __name__ == "__main__":
    # 이벤트가 몰리면 훅이 동시에 여러 개 실행된다. since.json 을 덮어쓰지 않도록 잠근다.
    if STATE_DIR:
        with open(os.path.join(STATE_DIR, "meta.lock"), "w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            main()
    else:
        main()
