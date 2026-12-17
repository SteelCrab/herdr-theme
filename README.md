# herdr-theme

Herdr용 테마 모음입니다. 데스크톱 앱(**Herdr App**) 테마 두 가지와 터미널 앱(**herdr TUI**) 테마 하나가 들어 있습니다.

| 테마 | 대상 | 폴더 | 설명 |
|---|---|---|---|
| **macOS** | Herdr App | [`app/macos`](app/macos) | macOS Tahoe Liquid Glass. 유리 메뉴 막대·탭 막대·Dock, 신호등 버튼 창, 프로젝트 아이콘 스페이스(아이콘·색 직접 고르기), SSH·머신 원격 연결, Spotlight·제어 센터·알림 센터·Launchpad·Mission Control. 라이트/다크 자동 전환 |
| **Ubuntu GNOME** | Herdr App | [`app/ubuntu`](app/ubuntu) | Yaru·Aubergine 상단 바와 Ubuntu Dock, GTK 헤더바, 칸반 보드, SSH·머신 허브 |
| **Lavender Dusk** | herdr TUI | [`tui`](tui) | 터미널 앱용 색상·상태 바·에이전트 보드 플러그인 |

| macOS | Ubuntu GNOME |
|---|---|
| ![macOS](app/macos/preview.png) | ![Ubuntu GNOME](app/ubuntu/preview.png) |

## 설치

```sh
gh repo clone SteelCrab/herdr-theme ~/herdr-theme
cd ~/herdr-theme

./install.sh            # Herdr App 테마 두 가지(ubuntu, macos)를 설치합니다
./install.sh macos      # 하나만 설치하고 창을 그 레이아웃으로 바꿉니다
./install.sh ubuntu --no-switch
./install.sh tui        # herdr TUI에 Lavender Dusk를 적용합니다 (기존 config.toml은 백업)
```

Windows에서는 PowerShell을 씁니다.

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1 macos
```

- 레이아웃은 `Ctrl+Shift+L`(macOS는 `Cmd+Shift+L`)이나 **Settings > Look**에서 바꿉니다.
- 업데이트: `git pull && ./install.sh`
- 제거: `./install.sh macos --uninstall` (그 레이아웃을 쓰는 중이면 `main`으로 돌아갑니다)

## 구조

```
app/
  macos/    layouts/macos.json · mods/macos/ · themes/macos-{dark,light}.json · RECIPE.md
  ubuntu/   layouts/linux.json · mods/linux/ · themes/*.json · RECIPE.md
tui/        config.toml · plugin/ · scripts/
install.sh  install.ps1
```

각 `app/<테마>/` 폴더는 Herdr 홈(`~/.config/herdr-app`)과 같은 모양이라 그대로 복사해도 됩니다. `RECIPE.md`는 다른 에이전트가 빈 폴더에서 같은 테마를 다시 만들 수 있게 쓴 설명서입니다.
