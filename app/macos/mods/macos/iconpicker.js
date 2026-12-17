import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, props, spaces, theme } from "herdr";
import { glass, spaceTile } from "./helpers.js";
import { MOD_ICON, SPACE_ICONS, autoIcon, pickedIcon, setSpaceIcon } from "./projects.js";

// Picker size, shared with its opener (menus.js) so the popup fits it.
export const PICKER_COLS = 4;
const CELL_W = 58;
const TILE = 40;
const GAP_X = 8;
const GAP_Y = 10;
const ROW_H = TILE + 4 + 15;
const PAD = 14;
const HEAD_H = 18;

export const PICKER_W = PAD * 2 + PICKER_COLS * CELL_W + (PICKER_COLS - 1) * GAP_X + 2;
export const PICKER_H =
  PAD * 2 + HEAD_H + 12 + Math.ceil(SPACE_ICONS.length / PICKER_COLS) * (ROW_H + GAP_Y) - GAP_Y + 2;

// Picks a space's icon from SPACE_ICONS: tiles in the space's color, the
// current one ringed in the accent color. "자동" shows the detected icon.
export default class SpaceIconPicker {
  render(cx) {
    const t = theme();
    const g = glass();
    const all = spaces();
    const space = all.find((s) => s.id === props()?.space) ?? all.find((s) => s.active);
    if (!space) return div();
    const tile = spaceTile(space).to;
    const current = pickedIcon(space.id) ?? "auto";

    const cell = (icon) => {
      const on = icon.id === current;
      const path = icon.id === "auto" ? autoIcon(space, cx, this) : MOD_ICON(icon.id);
      return v_flex()
        .id(`si-${icon.id}`)
        .w(CELL_W)
        .flex_none()
        .gap(4)
        .items_center()
        .cursor_pointer()
        .tooltip(icon.id === "auto" ? "프로젝트에 맞는 아이콘을 자동으로 고릅니다" : icon.label)
        .on_click(() => {
          setSpaceIcon(space.id, icon.id);
          const ov = props()?.overlay;
          if (ov) closeOverlay(ov);
        })
        .child(
          div()
            .relative()
            .w(TILE)
            .h(TILE)
            .rounded(11)
            .bg(tile)
            .border_2()
            .border_color(on ? t.accent : "#ffffff40")
            .hover((s) => s.border_color(on ? t.accent : "#ffffffb3"))
            .flex()
            .items_center()
            .justify_center()
            .child(div().absolute().top_0().left_0().right_0().h(TILE / 2).rounded_t(10).bg("#ffffff24"))
            .child(svg(path).size(20).text_color("#ffffff")),
        )
        .child(
          div()
            .text_size(11)
            .text_color(on ? t.accent : t.muted)
            .when(on, (d) => d.font_semibold())
            .child(icon.label),
        );
    };

    const rows = [];
    for (let i = 0; i < SPACE_ICONS.length; i += PICKER_COLS) {
      rows.push(h_flex().gap(GAP_X).children(SPACE_ICONS.slice(i, i + PICKER_COLS).map(cell)));
    }

    return v_flex()
      .id("mac-space-icon-picker")
      .size_full()
      .p(PAD)
      .gap(12)
      .rounded(18)
      .bg(g.menu)
      .border_1()
      .border_color(g.menuRing)
      .shadow_xl()
      .text_color(t.foreground)
      .child(
        h_flex()
          .h(HEAD_H)
          .gap(8)
          .items_center()
          .child(div().flex_none().text_size(13).font_semibold().child("스페이스 아이콘"))
          .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(space.name)),
      )
      .child(v_flex().gap(GAP_Y).children(rows));
  }
}
