import { focused, openOverlay, panes, run, spaces, window as appWindow } from "herdr";
import {
  activeSidePanel,
  dockShown,
  isDark,
  keyHint,
  openRole,
  setAppearance,
  toggleSidePanel,
} from "./helpers.js";
import { PICKER_H, PICKER_W } from "./iconpicker.js";

export const SEP = "sep";

// Overlay sizes shared by the menu bar, Dock and menus.
export const OPEN = {
  about: () => openRole("about", { kind: "dialog", width: 560, height: 330 }),
  spotlight: () => openRole("spotlight", { kind: "dialog", width: 640, height: 430 }),
  mission: () => openRole("mission", { kind: "dialog", width: 0.92, height: 0.88 }),
  launchpad: () => openRole("launchpad", { kind: "dialog", width: 0.82, height: 0.78 }),
  control: () => openRole("control", { kind: "popup", width: 330, height: 384, at: { x: 100000, y: 30 } }),
  notifications: () =>
    openRole("notifications", { kind: "popup", width: 360, height: 0.86, at: { x: 100000, y: 30 } }),
  newMenu: () => openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 }),
  // The space icon picker: under the pressed element, else in the middle.
  spaceIcon: (space, e) => {
    const b = e?.bounds;
    const place = b ? { kind: "popup", at: { x: b.x, y: b.y + b.height + 6 } } : { kind: "dialog" };
    return openRole("spaceicon", { ...place, width: PICKER_W, height: PICKER_H, props: { space } });
  },
};

const act = (label, action, args, extra = {}) => ({ label, action, args, ...extra });
const fn = (label, go, extra = {}) => ({ label, run: go, ...extra });

// Every menu's items: { label, action?, args?, run?, hint?, checked?, disabled? } or SEP.
export function menuItems(menu) {
  const space = spaces().find((s) => s.active);
  const pane = focused()?.pane ?? null;
  const zoomed = Boolean(panes().find((p) => p.pane === pane)?.zoomed);
  const side = activeSidePanel();
  const mac = appWindow()?.platform === "macos";

  switch (menu) {
    case "apple":
      return [
        fn("이 컴퓨터에 관하여", OPEN.about),
        SEP,
        act("시스템 설정…", "app.settings"),
        fn("Spotlight 검색", OPEN.spotlight),
        SEP,
        fn("Mission Control", OPEN.mission),
        fn("Launchpad", OPEN.launchpad),
        act("명령 팔레트…", "app.palette"),
        act("레이아웃 전환", "layout.switch"),
      ];
    case "app":
      return [
        act("Herdr의 새로운 기능", "app.whats_new"),
        act("업데이트 확인…", "app.check_updates"),
        SEP,
        act("설정…", "app.settings"),
        ...(mac
          ? [SEP, act("Herdr 가리기", "app.hide"), act("기타 가리기", "app.hide_others"), SEP, act("Herdr 종료", "app.quit")]
          : []),
      ];
    case "shell":
      return [
        act("새로운 탭", "tab.new", space ? { space: space.id } : undefined, { key: "tab.new" }),
        act("새로운 스페이스", "space.new"),
        fn("새로운 에이전트…", OPEN.newMenu),
        SEP,
        act("오른쪽으로 분할", "pane.split", { direction: "right", pane }, { key: "pane.split:right", disabled: !pane }),
        act("아래로 분할", "pane.split", { direction: "down", pane }, { key: "pane.split:down", disabled: !pane }),
        SEP,
        act("탭 이름 변경…", "tab.rename"),
        act("창 닫기", "pane.close", { pane }, { key: "pane.close", disabled: !pane }),
        act("탭 닫기", "tab.close"),
      ];
    case "edit":
      return [
        act("복사", "terminal.copy"),
        act("붙여넣기", "terminal.paste"),
        act("전체 선택", "terminal.select_all"),
        SEP,
        act("찾기…", "terminal.search"),
      ];
    case "view":
      return [
        fn("Finder 패널", () => toggleSidePanel("files"), { checked: side === "files" }),
        fn("Git 변경사항 패널", () => toggleSidePanel("changes"), { checked: side === "changes" }),
        act("Dock", "layout.toggle", { id: "dock" }, { checked: dockShown() }),
        SEP,
        act("확대", "app.zoom_in"),
        act("축소", "app.zoom_out"),
        act("실제 크기", "app.zoom_reset"),
        SEP,
        act(zoomed ? "모든 창 보기" : "이 창만 보기", "pane.zoom", { pane }, { key: "pane.zoom", disabled: !pane }),
        fn("다크 모드", () => setAppearance(!isDark()), { checked: isDark() }),
      ];
    case "window": {
      const list = spaces().slice(0, 9);
      return [
        act("최소화", "window.minimize"),
        act("확대/축소", "window.maximize"),
        SEP,
        act("다음 탭", "tab.next"),
        act("이전 탭", "tab.prev"),
        fn("Mission Control", OPEN.mission),
        fn("스페이스 아이콘 변경…", () => OPEN.spaceIcon(spaces().find((s) => s.active)?.id)),
        SEP,
        ...list.map((s) => act(s.name, "space.select", { id: s.id }, { checked: s.active, key: "" })),
      ];
    }
    case "help":
      return [
        act("Herdr 도움말", "app.help"),
        act("명령 팔레트", "app.palette"),
        act("피드백 보내기…", "app.feedback"),
      ];
    default:
      return [];
  }
}

export const ROW_H = 24;
export const SEP_H = 11;

export function menuHeight(menu) {
  const items = menuItems(menu);
  const seps = items.filter((i) => i === SEP).length;
  return 12 + (items.length - seps) * ROW_H + seps * SEP_H;
}

export function hintFor(item) {
  if (item.key === "") return "";
  return keyHint(item.key ?? item.action ?? "");
}

export function activate(item) {
  if (!item || item === SEP || item.disabled) return;
  if (item.run) item.run();
  else if (item.args) run(item.action, item.args);
  else run(item.action);
}

// Opens a dropdown under the pressed menu-bar item.
export function openMenu(menu, e) {
  const b = e?.bounds;
  const at = b ? { x: b.x, y: b.y + b.height + 1 } : "pointer";
  openRole("menu", { kind: "popup", width: 260, height: menuHeight(menu), at, props: { menu } });
}
