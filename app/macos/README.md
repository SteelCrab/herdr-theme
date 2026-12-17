# macOS 테마

Herdr App을 macOS 데스크톱처럼 꾸미는 레이아웃·모드·색상 테마입니다. 시스템이 라이트 모드면 `macos-light`, 다크 모드면 `macos-dark`가 자동으로 쓰입니다.

![macOS](preview.png)

## 설치

저장소 루트에서 실행합니다.

```sh
./install.sh macos
```

## 화면 구성

| 영역 | 설명 |
|---|---|
| **메뉴 막대** (28px) | 신호등 창 버튼(Linux·Windows), 사과 메뉴, `Herdr`·`셸`·`편집`·`보기`·`윈도우`·`도움말` 메뉴, 에이전트 상태, CPU·메모리, Spotlight, 제어 센터, 시계 |
| **탭 막대** | Safari처럼 같은 폭의 탭. 마우스를 올리면 왼쪽에 닫기 버튼이 나타납니다. 왼쪽은 스페이스(누르면 Mission Control), 오른쪽은 새 탭·에이전트 메뉴·분할·Git 패널 |
| **창** | 패인마다 macOS 창 모양 제목 막대. 신호등은 닫기(`pane.close`)·최소화(`tab.settle`)·확대(`pane.zoom`)이고, 포커스가 없는 창은 회색입니다. 제목은 가운데 정렬됩니다 |
| **Dock** | Finder(파일 패널), Launchpad, 터미널, Mission Control, 스페이스, 실행 중인 에이전트, 시스템 설정. 마우스를 올리면 아이콘이 커지고, 입력이 필요한 에이전트에는 빨간 배지가 붙습니다 |

## 오버레이

| 이름 | 여는 방법 | 내용 |
|---|---|---|
| Spotlight | 메뉴 막대 🔍, `macos.spotlight` | 탭·에이전트·스페이스·동작·설치된 코딩 에이전트 검색. ↑↓, Enter |
| 제어 센터 | 메뉴 막대 토글 아이콘, `macos.control` | Finder·Git·Dock 토글, 다크 모드, 집중 모드(패인 확대), 화면 배율, 에이전트 요약 |
| 알림 센터 | 시계·에이전트 상태, `macos.notifications` | 날짜, 달력, CPU·메모리 막대, 에이전트 알림(누르면 이동) |
| Launchpad | Dock, `macos.launchpad` | Herdr 도구와 설치된 코딩 에이전트 실행 |
| Mission Control | Dock·탭 막대의 스페이스, `macos.mission` | 스페이스 목록과 현재 스페이스의 창(터미널 마지막 줄 미리 보기) |
| 이 컴퓨터에 관하여 | 사과 메뉴·CPU 항목, `macos.about` | OS, 커널, CPU, 코어, 메모리, 업타임, Herdr 버전 |

`macos.*` 명령은 명령 팔레트(macOS 그룹)에 있고, `keys.json`에 단축키로 묶을 수도 있습니다. 예: `"cmd-space": "macos.spotlight"`.

## Settings > Look 옵션

- **Desktop wallpaper**: Sequoia Blue · Sonoma Hills · Big Sur Dusk · Graphite
- **Dock position**: 아래 · 왼쪽 · 숨김
- **Window spacing**: 4px · 10px · 16px

## 참고

- 다크 모드 스위치는 `settings.json`의 `appearance`를 바꿉니다. 따라서 Herdr 전체의 라이트/다크가 함께 바뀝니다.
- 글꼴은 Herdr에 들어 있는 Geist와 Geist Mono를 씁니다. Apple 글꼴은 배포할 수 없어서 넣지 않았습니다.
- macOS에서는 시스템 신호등 버튼이 메뉴 막대 왼쪽(`traffic_lights: [12, 8]`)에 놓이고, 모드는 그 자리를 비워 둡니다. 이 배치는 Linux에서만 확인했습니다.
