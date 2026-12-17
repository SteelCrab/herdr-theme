import { View, div } from "gpui-kit";
import { props } from "herdr";
import TopBar from "./topbar.js";
import Dock from "./dock.js";
import TabBar from "./tabbar.js";
import HeaderBar from "./headerbar.js";
import KanbanBoard from "./kanban.js";
import SshMachineHub from "./ssh.js";
import {
  QuickSettingsOverlay,
  CalendarCenterOverlay,
  ActivitiesOverlay,
  AppGridOverlay,
  AboutUbuntuOverlay,
} from "./overlays.js";

const ROLES = {
  topbar: TopBar,
  dock: Dock,
  tabbar: TabBar,
  headerbar: HeaderBar,
  kanban: KanbanBoard,
  ssh: SshMachineHub,
  quick: QuickSettingsOverlay,
  calendar: CalendarCenterOverlay,
  activities: ActivitiesOverlay,
  apps: AppGridOverlay,
  about: AboutUbuntuOverlay,
};

export default class LinuxDesktopMod extends View {
  init(p, cx) {
    const pr = props() ?? p ?? {};
    const roleName = pr.role || (pr.overlay ? "activities" : "about");
    const RoleClass = ROLES[roleName];
    this.impl = RoleClass ? new RoleClass() : null;
    this.impl?.init?.(pr, cx);
  }

  render(cx) {
    if (!this.impl) {
      return div().child(`linux mod: unknown role "${props()?.role}"`);
    }
    return this.impl.render(cx);
  }
}
