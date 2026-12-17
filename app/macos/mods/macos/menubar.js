import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import {
  agents,
  checking,
  nextCommand,
  run,
  setBadge,
  setWindowTitle,
  spaces,
  window as appWindow,
} from "herdr";
import { ICON, LIGHTS, glass, host, menuClock, own } from "./helpers.js";
import { OPEN, openMenu } from "./menus.js";

// `macos.<name>` commands (palette, keys.json, `herdr-app do`) reach the menu bar.
const COMMANDS = {
  spotlight: () => OPEN.spotlight(),
  launchpad: () => OPEN.launchpad(),
  mission: () => OPEN.mission(),
  remote: () => OPEN.remote(),
  control: () => OPEN.control(),
  notifications: () => OPEN.notifications(),
  about: () => OPEN.about(),
  apple: () => openMenu("apple"),
  space_icon: () => OPEN.spaceIcon(spaces().find((s) => s.active)?.id),
};
import { Sampler, loadHostFacts } from "./sysinfo.js";

// The menu-bar menus, left to right. Each opens a dropdown (overlay role "menu").
const MENUS = [
  { id: "app", label: "Herdr", bold: true },
  { id: "shell", label: "셸" },
  { id: "edit", label: "편집" },
  { id: "view", label: "보기" },
  { id: "window", label: "윈도우" },
  { id: "help", label: "도움말" },
];

function trafficLight(id, color, ring, glyph, cmd, hovered) {
  return own(div())
    .id(id)
    .w(12)
    .h(12)
    .flex_none()
    .rounded_full()
    .bg(color)
    .border_1()
    .border_color(ring)
    .flex()
    .items_center()
    .justify_center()
    .cursor_pointer()
    .on_click(() => run(cmd))
    .when(hovered, (el) => el.child(svg(ICON(glyph)).size(8).text_color(LIGHTS.glyph)));
}

export default class MenuBar {
  init(_props, cx) {
    this.clock = menuClock();
    this.lightsHover = false;
    this.lastTitle = null;
    this.lastBadge = null;
    this.sampler = new Sampler();
    if (checking()) return;

    cx.spawn(async (cx) => {
      await loadHostFacts();
      await this.sampler.sample();
      cx.notify();
    });
    cx.spawn(async () => {
      for (;;) {
        const c = await nextCommand();
        COMMANDS[c]?.();
      }
    });
    cx.timer.every(5000, (cx) => {
      if (appWindow()?.visible === false) return;
      cx.spawn(async (cx) => {
        await this.sampler.sample();
        this.clock = menuClock();
        cx.notify();
      });
    });
  }

  item(g, id, child, onDown, tip) {
    return h_flex()
      .id(id)
      .h(22)
      .px(9)
      .flex_none()
      .items_center()
      .rounded_full()
      .cursor_pointer()
      .when(Boolean(tip), (el) => el.tooltip(tip))
      .hover((s) => s.bg(g.hover))
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        onDown(e);
      })
      .on_mouse_down("right", (_e, cx) => cx.stop_propagation())
      .child(child);
  }

  render() {
    const g = glass();
    const w = appWindow() ?? {};
    const allSpaces = spaces();
    const space = allSpaces.find((s) => s.active) ?? allSpaces[0];
    const all = agents();
    const blocked = all.filter((a) => a.status === "blocked").length;
    const working = all.filter((a) => a.status === "working").length;
    const done = all.filter((a) => a.status === "done").length;

    if (!checking()) {
      const title = space ? `${space.name} — Herdr` : "Herdr";
      if (title !== this.lastTitle) {
        this.lastTitle = title;
        setWindowTitle(title);
      }
      const badge = blocked ? String(blocked) : null;
      if (badge !== this.lastBadge) {
        this.lastBadge = badge;
        setBadge(badge);
      }
    }

    const systemLights = w.platform === "macos" && w.titlebar === "none" && !w.fullscreen;

    const lights = h_flex()
      .id("mb-lights")
      .flex_none()
      .gap(8)
      .pl(4)
      .pr(10)
      .items_center()
      .on_hover((h, cx) => {
        this.lightsHover = h;
        cx.notify();
      })
      .child(trafficLight("mb-close", LIGHTS.close, LIGHTS.closeRing, "close", "window.close", this.lightsHover))
      .child(trafficLight("mb-min", LIGHTS.min, LIGHTS.minRing, "minus", "window.minimize", this.lightsHover))
      .child(trafficLight("mb-zoom", LIGHTS.zoom, LIGHTS.zoomRing, "expand", "window.maximize", this.lightsHover));

    const status = (() => {
      if (blocked > 0) {
        return h_flex()
          .gap(5)
          .items_center()
          .child(div().w(7).h(7).rounded_full().bg("#ff453a"))
          .child(div().font_semibold().child(`${blocked}`));
      }
      if (working > 0) {
        return h_flex()
          .gap(5)
          .items_center()
          .child(svg(ICON("spinner")).size(12).text_color(g.text).spin(900))
          .child(div().child(`${working}`));
      }
      if (done > 0) {
        return h_flex()
          .gap(5)
          .items_center()
          .child(div().w(7).h(7).rounded_full().bg("#32d74b"))
          .child(div().child(`${done}`));
      }
      return svg(ICON("bell")).size(13).text_color(g.text);
    })();

    const statusTip =
      blocked > 0
        ? `에이전트 ${blocked}개가 입력을 기다립니다`
        : working > 0
          ? `에이전트 ${working}개 작업 중`
          : done > 0
            ? `에이전트 ${done}개 완료`
            : "알림 센터";

    const cpuLabel =
      host.cpu !== null && host.memUsed ? `${host.cpu}%  ${host.memUsed}G` : host.cpu !== null ? `${host.cpu}%` : "—";

    return h_flex()
      .id("mac-menubar")
      .size_full()
      .px(6)
      .items_center()
      .justify_between()
      .bg(g.bar)
      .text_color(g.text)
      .text_size(13)
      .when(systemLights, (el) => el.pl(78))
      .child(
        h_flex()
          .flex_1()
          .min_w(0)
          .items_center()
          .gap(1)
          .when(Boolean(w.buttons) && !systemLights, (el) => el.child(lights))
          .child(
            this.item(
              g,
              "mb-apple",
              svg(ICON("apple")).size(14).text_color(g.text),
              (e) => openMenu("apple", e),
            ),
          )
          .children(
            MENUS.map((m) =>
              this.item(
                g,
                `mb-${m.id}`,
                div().when(Boolean(m.bold), (d) => d.font_bold()).child(m.label),
                (e) => openMenu(m.id, e),
              ),
            ),
          ),
      )
      .child(
        h_flex()
          .flex_none()
          .items_center()
          .gap(1)
          .child(
            this.item(
              g,
              "mb-agents",
              status,
              OPEN.notifications,
              statusTip,
            ),
          )
          .child(
            this.item(
              g,
              "mb-cpu",
              h_flex()
                .gap(5)
                .items_center()
                .text_size(12)
                .child(svg(ICON("monitor")).size(13).text_color(g.text))
                .child(cpuLabel),
              OPEN.about,
              "CPU · 메모리 (이 컴퓨터에 관하여)",
            ),
          )
          .child(
            this.item(
              g,
              "mb-spotlight",
              svg(ICON("search")).size(13).text_color(g.text),
              OPEN.spotlight,
              "Spotlight",
            ),
          )
          .child(
            this.item(
              g,
              "mb-control",
              svg(ICON("control")).size(14).text_color(g.text),
              OPEN.control,
              "제어 센터",
            ),
          )
          .child(
            this.item(
              g,
              "mb-clock",
              div().child(this.clock),
              OPEN.notifications,
              "알림 센터",
            ),
          ),
      );
  }
}
