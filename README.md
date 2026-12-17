# herdr — Lavender Dusk

## 캡처

![Lavender Dusk 테마와 UI](screenshots/overview.png)

## 적용 방법

1. 저장소를 받습니다.

   ```sh
   gh repo clone herdr-theme ~/herdr-theme
   cd ~/herdr-theme
   ```

2. 설정 파일과 상태 바 스크립트를 복사합니다. 기존 `config.toml`은 덮어씁니다.

   ```sh
   mkdir -p ~/.config/herdr/scripts
   cp config.toml ~/.config/herdr/config.toml
   cp scripts/agents-status.sh ~/.config/herdr/scripts/
   chmod +x ~/.config/herdr/scripts/agents-status.sh
   ```

3. 설정을 검사하고 바로 적용합니다. herdr를 다시 시작할 필요는 없습니다.

   ```sh
   herdr config check
   herdr server reload-config
   ```

   herdr 안에서는 `prefix+shift+R`로도 적용할 수 있습니다.

필요한 프로그램:

- `jq`: 상태 바의 에이전트 요약에 사용합니다. 없으면 `brew install jq`로 설치합니다.
- `btop`: `prefix+m` 팝업에 사용합니다. 없으면 `brew install btop`으로 설치합니다.
