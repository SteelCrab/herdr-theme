# herdr — Lavender Dusk

## 캡처

터미널의 밝은/어두운 모드를 따라 색이 자동으로 바뀝니다.

| 어두운 모드 | 밝은 모드 |
|---|---|
| ![어두운 모드 기본 화면](screenshots/overview-dark.png) | ![밝은 모드 기본 화면](screenshots/overview-light.png) |
| ![어두운 모드 에이전트 보드](screenshots/board-dark.png) | ![밝은 모드 에이전트 보드](screenshots/board-light.png) |

## 적용 방법

저장소 루트의 `./install.sh tui`가 아래 2–4단계를 한 번에 합니다. 기존 `config.toml`은 `config.toml.bak-<시각>`으로 남겨 둡니다.

1. 저장소를 받고 `tui` 폴더로 들어갑니다.

   ```sh
   gh repo clone SteelCrab/herdr-theme ~/herdr-theme
   cd ~/herdr-theme/tui
   ```

2. 설정 파일과 상태 바 스크립트를 복사합니다. 기존 `config.toml`은 덮어씁니다.

   ```sh
   mkdir -p ~/.config/herdr/scripts
   cp config.toml ~/.config/herdr/config.toml
   cp scripts/agents-status.sh ~/.config/herdr/scripts/
   chmod +x ~/.config/herdr/scripts/agents-status.sh
   ```

3. 플러그인을 연결합니다. 에이전트 보드, 개발 레이아웃, 사이드바 정보(변경 파일 수, 상태 시작 시각)를 담당합니다.

   ```sh
   herdr plugin link ~/herdr-theme/tui/plugin
   ```

4. 설정을 검사하고 바로 적용합니다. herdr를 다시 시작할 필요는 없습니다.

   ```sh
   herdr config check
   herdr server reload-config
   ```

   herdr 안에서는 `prefix+shift+R`로도 적용할 수 있습니다.

단축키:

- `prefix+a`: 에이전트 보드
- `prefix+d`: 개발 레이아웃 (에이전트 | shell / git)
- `prefix+t`: 임시 터미널 팝업
- `prefix+m`: 시스템 모니터 (btop)

밝은/어두운 모드:

- 터미널이 알려 주는 모드를 따릅니다. Ghostty는 `theme = light:…,dark:…`처럼 모드별 테마를 쓰면 함께 바뀝니다.
- 어두운 색은 배경 `#282c34`, 밝은 색은 배경 `#ffffff`에 맞췄습니다.

필요한 프로그램:

- `python3`: 플러그인에 사용합니다. macOS에 기본으로 있습니다.
- `jq`: 상태 바의 에이전트 요약에 사용합니다. 없으면 `brew install jq`로 설치합니다.
- `btop`: `prefix+m` 팝업에 사용합니다. 없으면 `brew install btop`으로 설치합니다.
