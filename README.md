# Herdr Ubuntu GNOME Theme (`herdr-app-theme`)

**Herdr App**을 **Ubuntu GNOME (Yaru Dark · Canonical Aubergine · Ubuntu Orange `#e95420`)** 데스크톱 환경으로 구성하는 멀티 플랫폼 레이아웃·모드·컬러 테마 패키지입니다.

- **모든 OS 호환**: **Linux**, **macOS**, **Windows (네이티브 & WSL)** 모두 지원
- **폰트 내장 (`mods/linux/fonts/`)**: `Ubuntu Sans` 및 `Ubuntu Sans Mono` 폰트가 모드에 번들링되어 다른 머신에 별도 폰트를 설치할 필요가 없습니다.

![Ubuntu GNOME Preview](preview.png)

---

## 다른 머신에 설치하는 3가지 방법

### 1) Linux / macOS (원클릭 스크립트)

```bash
git clone https://github.com/SteelCrab/herdr-app-theme.git
cd herdr-app-theme
./install.sh
```

> Private 저장소이므로 `gh repo clone SteelCrab/herdr-app-theme` 또는 SSH(`git@github.com:SteelCrab/herdr-app-theme.git`)를 사용해도 됩니다.

### 2) Windows (PowerShell)

```powershell
git clone https://github.com/SteelCrab/herdr-app-theme.git
cd herdr-app-theme
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

### 3) Herdr 안의 코딩 에이전트에게 맡기기

다른 머신의 Herdr 터미널에서 Claude Code / Antigravity / Codex 등을 열고 아래처럼 요청하면 [`RECIPE.md`](RECIPE.md) 규격에 맞춰 자동 설치합니다.

> `"SteelCrab/herdr-app-theme 클론해서 Herdr 레이아웃으로 설치해줘"`

---

## 주요 구성 및 기능

| 구성 요소 | 경로 | 설명 |
|---|---|---|
| **레이아웃** | `layouts/linux.json`, `layouts/linux.svg` | `Ubuntu GNOME` 전체 데스크톱 레이아웃 및 설정 프리뷰 |
| **다크/라이트 테마** | `themes/ubuntu-yaru.json`, `themes/ubuntu-yaru-light.json` | Yaru 다크(Aubergine) & Yaru 라이트 테마 (`main` 레이아웃에서도 단독 선택 가능) |
| **GNOME Top Bar** | `mods/linux/topbar.js` | 다이내믹 워크스페이스 점(휠 전환), 브랜치 배지, 중앙 시계·에이전트 알림, OS별 CPU/RAM 모니터, Quick Settings |
| **Ubuntu Dock** | `mods/linux/dock.js` | 좌측 스페이스·에이전트 독, 실행 인디케이터, 터미널/에이전트 런처, Nautilus 파일 토글, 9점 Show Apps |
| **GTK4 탭 & 헤더바** | `mods/linux/tabbar.js`, `mods/linux/headerbar.js` | Adwaita 탭 스트립(최소화 탭 복원 지원) 및 Yaru 원형 창 컨트롤 헤더바 |
| **GNOME 오버레이 5종** | `mods/linux/overlays.js` | `Activities`, `Quick Settings`, `캘린더·알림 센터`, `Show Applications`, `About System (Neofetch)` |
| **내장 폰트** | `mods/linux/fonts/` | `Ubuntu Sans`, `Ubuntu Sans Mono` 자동 로드 |

---

## 단축키 & 커스터마이징

- **레이아웃 전환**: `Ctrl+Shift+L` (기존 `main` 레이아웃과 언제든 전환)
- **좌측 Ubuntu Dock 토글**: `Ctrl+Shift+B`
- **Settings > Look 옵션**:
  - **Desktop wallpaper**: `Ubuntu Aubergine` / `Canonical Plum` / `Yaru Dark Slate`
  - **Ubuntu Dock**: `Full Panel` / `Floating Dock`
  - **Window gaps**: `Tiled (0px)` / `Compact (4px)` / `GNOME (8px)` / `Spacious (14px)`

## 업데이트 및 제거

```bash
# 업데이트
git pull && ./install.sh

# 제거 (기존 main 레이아웃으로 복귀 후 파일 삭제)
./install.sh --uninstall
```
