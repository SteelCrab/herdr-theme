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
| **레이아웃** | `layouts/linux.json`, `layouts/linux.svg` | `Ubuntu GNOME` 데스크톱 레이아웃 (사이드바 드래그 리사이즈·칸반 패널 포함) |
| **어두운·밝은 테마 4종** | `themes/*.json` | **어두운 테마**(`ubuntu-yaru`, `ubuntu-yaru-dark-slate`) & **밝은 테마**(`ubuntu-yaru-light`, `gnome-adwaita-light`) |
| **칸반 보드** | `mods/linux/kanban.js` | 4열 칸반(`할 일`·`진행 중`·`검토`·`완료`), 우선순위, 스페이스 필터, 카드에서 코딩 에이전트 즉시 실행, 사이드 패널/전체 탭/분할 창 지원 |
| **사이드바 확대 & 독** | `mods/linux/dock.js` | `60px` 아이콘 독 ↔ `264px`/`328px` 상세 사이드바 원클릭 확대·축소 및 마우스 경계 드래그 리사이즈 (`58px`~`420px`) |
| **GNOME Top Bar** | `mods/linux/topbar.js` | 사이드바 확대 버튼, 워크스페이스 점, 중앙 시계·알림, CPU/RAM, 칸반/파일/Git 토글, `☀/🌙` 테마 토글, Quick Settings |
| **GTK4 탭 & 헤더바** | `mods/linux/tabbar.js`, `mods/linux/headerbar.js` | Adwaita 탭 스트립(최소화 탭 복원 지원) 및 Yaru 원형 창 컨트롤 헤더바 |
| **GNOME 오버레이 5종** | `mods/linux/overlays.js` | `Activities`, `Quick Settings`(테마 4종·사이드바 프리셋), `캘린더·알림 센터`, `Show Applications`, `About System (Neofetch)` |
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
