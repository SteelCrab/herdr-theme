import { View, div } from "gpui-kit";
import { props } from "herdr";
import MenuBar from "./menubar.js";
import Dock from "./dock.js";
import TabBar from "./tabbar.js";
import TitleBar from "./titlebar.js";
import SpaceIconPicker from "./iconpicker.js";
import RemoteConnection from "./remote.js";
import AgentIslandList from "./island.js";
import {
  MenuOverlay,
  SpotlightOverlay,
  ControlCenterOverlay,
  NotificationCenterOverlay,
  LaunchpadOverlay,
  MissionControlOverlay,
  AboutOverlay,
} from "./overlays.js";

const ROLES = {
  menubar: MenuBar,
  dock: Dock,
  tabbar: TabBar,
  titlebar: TitleBar,
  menu: MenuOverlay,
  spotlight: SpotlightOverlay,
  control: ControlCenterOverlay,
  notifications: NotificationCenterOverlay,
  launchpad: LaunchpadOverlay,
  mission: MissionControlOverlay,
  about: AboutOverlay,
  spaceicon: SpaceIconPicker,
  remote: RemoteConnection,
  island: AgentIslandList,
};

// One mod, many roles: the layout and overlays pass `props().role`.
// Opened bare (palette, mod.open) it shows Spotlight.
export default class MacDesktop extends View {
  init(p, cx) {
    const pr = props() ?? p ?? {};
    const role = pr.role || (pr.overlay ? "spotlight" : "about");
    const Role = ROLES[role];
    this.impl = Role ? new Role() : null;
    this.impl?.init?.(pr, cx);
  }

  render(cx) {
    if (!this.impl) return div().child(`macos mod: unknown role "${props()?.role}"`);
    return this.impl.render(cx);
  }

  async close(cx) {
    await this.impl?.close?.(cx);
  }
}
