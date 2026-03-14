# Video Player Interaction Prototype – 작업 로그

## 프로젝트 개요
- Figma 디자인 기반 비디오 플레이어 인터랙션 프로토타입
- 단일 HTML 파일 (React 18 + Babel CDN)
- 디바이스: iPhone X (375×812)

## 파일 구조
- `media-player.html` — 현재 작업 파일
- `media-player-v1.html` — v1 백업 (제스처 오버레이 애니메이션 완성)
- `media-player-v2.html` — v2 백업 (Play/Pause Figma inset + 세부 설정 완료)

---

## UI 상태 머신
| 상태 | 설명 |
|------|------|
| UI_OFF | 모든 UI 숨김 |
| UI_ON_BOTTOM | 하단 UI만 표시 (프로그레스바 + 시간 + 사운드) |
| UI_ON | 전체 UI 표시 (센터 컨트롤 + 하단 UI) |
| PAUSED | 일시정지 상태 (전체 UI 표시) |

## 인터랙션 스펙
- **싱글 탭**: UI_OFF → UI_ON / UI_ON_BOTTOM → UI_OFF / UI_ON → UI_OFF / PAUSED → UI_OFF
- **더블 탭**: ±10초 스킵 + 제스처 피드백 + 즉시 UI_OFF
- **3초 자동 숨김**: UI_ON, UI_ON_BOTTOM 상태에서 3초 후 UI_OFF
- **최초 진입**: UI_ON_BOTTOM 상태, 3초 내 탭 시 UI_OFF

## 사운드 토글
- ON ↔ OFF 2상태 토글 (MUTE 케이스 제거됨)

---

## 완료된 작업 (시간순)

### Phase 1 – 초기 구현
- Figma 디자인 컨텍스트로부터 pixel-perfect 레이아웃 구현
- 4가지 UI 상태 머신 + 탭/더블탭 감지 (300ms threshold)
- 센터 컨트롤 (skip 10s, play/pause), 하단 UI (시간, 사운드, 프로그레스바)
- 상태바, 닫기 버튼, 홈 인디케이터

### Phase 2 – 제스처 애니메이션
- 순차적 화살표 애니메이션 (delay 0/0.2/0.4s, fade-in-out 0.6s)
- "10초" 텍스트 fade-in 0.3s → fade-out 0.3s (delay 0.7s)
- 제스처 시 즉시 UI_OFF

### Phase 3 – 하단 UI 간격 수정
- 프로그레스바 paddingTop:10 방식으로 터치 영역 확보
- 텍스트 행 marginBottom:2로 간격 최소화
- 프로그레스바 바가 하단에 flush 배치

### Phase 4 – 제스처 오버레이
- 솔리드 원형 (NOT 그라디언트): rgba(255,255,255,0.20), borderRadius:50%
- Figma 원본 좌표: 334×663, forward left:208/top:78, back left:-167/top:78
- 애니메이션: scale 1→1.2→1, opacity 0→1→0 (0.6s ease-out)
- 미디어 영역 마스킹: 컨테이너 left:0/top:78/width:375/height:667 + overflow:hidden

### Phase 5 – 사운드 아이콘
- SVG viewBox 기반 정확한 사이즈: soundOn 20.75×18.04, soundOff 24×24
- 3상태 프리렌더링 + opacity 토글 (깜빡임 제거)
- 전환 애니메이션 완전 제거

### Phase 6 – 세부 설정
- 최초 진입 3초 내 탭 → UI_OFF (UI_ON_BOTTOM → UI_OFF)
- Sound MUTE 케이스 제거 (ON↔OFF만 토글)
- Skip 10s 시 프로그레스바 즉시 반영 (skipJump 플래그로 transition 비활성화)
- UI ON 등장 애니메이션 제거 (센터 컨트롤 + 하단 UI 모두)
- 이미지 preload (play/pause, sound, skip, gesture arrow — `<link rel="preload">`)
- 디버그 상태표시바 개선 (UI/PLAY/SOUND 3상태 + 색상 구분, 구분선 흐리게)

### Phase 7 – 아이콘 사이즈 정리
- Play/Pause: 67×67 영역 프레임 통일
- Figma 원본 inset 값으로 각각 배치 (nested div 방식)
  - Pause: inset `[18.28% 28.36% 18.28% 28.36%]` → 대칭, 확장 inset `-9.88% -14.49%`
  - Play: inset `[17.16% 18.72% 17.16% 28.51%]` → 광학 보정 (오른쪽 시프트), 확장 inset `[-5.27% -6.04% -5.27% -10.83%]`
- 두 아이콘 모두 프리렌더링 + opacity 토글 (깜빡임 없음)
- 새 Figma temp 파일에서 정확한 좌표 확인: `t4ZFyAjmJAlg2Cpymu0PHM` node `39:1676`

---

## 버전 히스토리
| 버전 | 파일명 | 시점 |
|------|--------|------|
| v1 | `media-player-v1.html` | 제스처 오버레이 애니메이션 완성 |
| v2 | `media-player-v2.html` | Play/Pause Figma 원본 inset + 세부 설정 완료 |

## 진행 중 / 미해결
- 원본 Figma 파일(`dPFnMVwLSfOqV5aYMSNiu0`) 접근 만료 → temp 파일(`t4ZFyAjmJAlg2Cpymu0PHM`)로 대체
- 에셋 URL은 아직 유효 (7일 한정)

## Figma 에셋 URL
| 에셋 | URL |
|------|-----|
| video | figma.com/api/mcp/asset/99a9b81c-... |
| pauseIcon | figma.com/api/mcp/asset/004c5409-... |
| playIcon | figma.com/api/mcp/asset/23a8269e-... |
| soundOn | figma.com/api/mcp/asset/629f7104-... |
| soundOff | figma.com/api/mcp/asset/ab5d4cf6-... |
| skipBackUnion | figma.com/api/mcp/asset/6a8c1e37-... |
| skipFwdUnion | figma.com/api/mcp/asset/2f5bb13f-... |
| gestureArrow | figma.com/api/mcp/asset/cf305094-... |

## SVG viewBox 참고
| 아이콘 | viewBox | 비고 |
|--------|---------|------|
| pause | 37.40×50.90 | drop-shadow stdDeviation=1 포함 |
| play | 41.32×48.64 | drop-shadow stdDeviation≈1 포함 |
| soundOn | 20.75×18.04 | — |
| soundOff | 24×24 | 슬래시 포함 |
| soundMuteSpeaker | 12.65×17.84 | — |
| soundMuteX | 5.99×5.99 | — |
