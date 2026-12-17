# macOS 테마

Herdr App을 macOS Tahoe의 **Liquid Glass** 데스크톱처럼 꾸미는 레이아웃·모드·색상 테마입니다. 메뉴 막대, 탭 막대, Dock은 반투명 유리 재질입니다. 시스템이 라이트 모드면 `macos-light`, 다크 모드면 `macos-dark`가 자동으로 쓰입니다.

![macOS](preview.png)

## 설치

저장소 루트에서 실행합니다.

```sh
./install.sh macos
```

## 화면 구성

| 영역 | 설명 |
|---|---|
| **메뉴 막대** (28px) | 반투명 유리 막대. 신호등 창 버튼(Linux·Windows), 사과 메뉴, `Herdr`·`셸`·`편집`·`보기`·`윈도우`·`도움말` 메뉴, 에이전트 상태, CPU·메모리, Spotlight, 제어 센터, 시계. 항목에 마우스를 올리면 캡슐 모양으로 강조됩니다 |
| **탭 막대** (38px) | 떠 있는 유리 캡슐. 탭도 캡슐 모양이고, 마우스를 올리면 왼쪽에 닫기 버튼이 나타납니다. 왼쪽은 스페이스(아이콘을 누르면 아이콘 선택, 이름을 누르면 Mission Control), 오른쪽은 새 탭·에이전트 메뉴·분할·Git 패널 |
| **창** | 패인마다 macOS Tahoe 창. 모서리가 16px로 둥글고 그림자가 있습니다. 제목 막대와 내용 사이에 구분선이 없습니다. 신호등은 닫기(`pane.close`)·최소화(`tab.settle`)·확대(`pane.zoom`)이고, 포커스가 없는 창은 회색입니다 |
| **Dock** | 둥근 유리 판. Finder(파일 패널), Launchpad, 터미널, Mission Control, 스페이스, 실행 중인 에이전트, 시스템 설정. 아이콘 윗부분에 광택이 있습니다. 마우스를 올리면 아이콘이 커지고, 입력이 필요한 에이전트에는 빨간 배지가 붙습니다. 스페이스를 오른쪽 클릭하면 macOS Dock처럼 아이콘 위에 메뉴가 열립니다(아이콘 변경, 열기, 새 탭, 이름 변경, 워크트리, 닫기) |

## 스페이스 아이콘

스페이스는 글자 대신 아이콘으로 보입니다. Dock, 탭 막대, Mission Control, Spotlight에서 같은 아이콘과 색을 씁니다.

- **자동(기본)**: 스페이스의 터미널이 있는 git 저장소(아니면 폴더)에서 프로젝트 종류를 찾습니다. 예: `build.zig` → Zig, `Cargo.toml` → Rust, `package.json` → Node.js, `pyproject.toml` → Python. 찾지 못하면 git 저장소는 브랜치 아이콘, 그 밖에는 폴더 아이콘입니다.
- **직접 고르기**: 폴더·터미널·코드·Git·서버·웹·데이터·문서·로켓·번개·별 중에서 고릅니다. 선택은 스페이스마다 저장됩니다. "자동"을 고르면 다시 자동으로 돌아갑니다.
  - Dock의 스페이스 아이콘을 오른쪽 클릭하고 **아이콘 변경…** 을 고릅니다.
  - 탭 막대의 스페이스 아이콘을 누릅니다.
  - Mission Control에서 스페이스 썸네일의 아이콘을 누릅니다.
  - `윈도우` 메뉴의 **스페이스 아이콘 변경…** 또는 명령 `macos.space_icon`을 씁니다.
- **색**: 스페이스 이름으로 정합니다. 스페이스가 8개 이하이면 색이 겹치지 않습니다.

## 오버레이

| 이름 | 여는 방법 | 내용 |
|---|---|---|
| Spotlight | 메뉴 막대 🔍, `macos.spotlight` | 탭·에이전트·스페이스·동작·설치된 코딩 에이전트 검색. ↑↓, Enter |
| 제어 센터 | 메뉴 막대 토글 아이콘, `macos.control` | Finder·Git·Dock 토글, 다크 모드, 집중 모드(패인 확대), 화면 배율, 에이전트 요약 |
| 알림 센터 | 시계·에이전트 상태, `macos.notifications` | 날짜, 달력, CPU·메모리 막대, 에이전트 알림(누르면 이동) |
| Launchpad | Dock, `macos.launchpad` | Herdr 도구와 설치된 코딩 에이전트 실행 |
| Mission Control | Dock·탭 막대의 스페이스, `macos.mission` | 위쪽 유리 막대에 스페이스를 작은 바탕화면으로 보여 줍니다(탭 수만큼 작은 창, 아이콘, 상태). 아래에는 현재 스페이스의 창을 공간에 맞는 크기로 보여 줍니다. 터미널 미리보기는 3초마다 새로 고칩니다. 썸네일을 한 번 누르면 스페이스를 바꾸고, 두 번 누르면 바꾸고 닫습니다 |
| 이 컴퓨터에 관하여 | 사과 메뉴·CPU 항목, `macos.about` | OS, 커널, CPU, 코어, 메모리, 업타임, Herdr 버전 |

`macos.*` 명령은 명령 팔레트(macOS 그룹)에 있고, `keys.json`에 단축키로 묶을 수도 있습니다. 예: `"cmd-space": "macos.spotlight"`.

## Settings > Look 옵션

- **Desktop wallpaper**: Tahoe Blue(기본) · Liquid Glass(실제 바탕화면이 흐리게 비침) · Sequoia Blue · Sonoma Hills · Big Sur Dusk · Graphite
- **Dock position**: 아래 · 왼쪽 · 숨김
- **Window spacing**: 4px · 10px · 16px

## 참고

- 레이아웃은 `window_blur`를 켭니다. 그래서 **Liquid Glass** 배경을 고르면 창 뒤의 실제 바탕화면이 흐리게 비칩니다. 뒤에 흰 창이 있으면 흐린 흰색만 보이므로 기본값은 Tahoe Blue입니다.
- 메뉴와 큰 패널(Mission Control)은 불투명합니다. 투명도가 조금이라도 있으면 뒤의 터미널 글자가 비치기 때문입니다.
- 다크 모드 스위치는 `settings.json`의 `appearance`를 바꿉니다. 따라서 Herdr 전체의 라이트/다크가 함께 바뀝니다.
- 글꼴은 Herdr에 들어 있는 Geist와 Geist Mono를 씁니다. Apple 글꼴은 배포할 수 없어서 넣지 않았습니다.
- macOS에서는 시스템 신호등 버튼이 메뉴 막대 왼쪽(`traffic_lights: [12, 8]`)에 놓이고, 모드는 그 자리를 비워 둡니다. 이 배치는 Linux에서만 확인했습니다.
