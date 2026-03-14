# Video Player Interaction Prototype – Handoff

## 개요
Figma 디자인 기반 비디오 플레이어 인터랙션 프로토타입.
단일 HTML 파일 (React 18 + Babel CDN), 브라우저에서 바로 열어 인터랙션 체험 가능.

- 디바이스: iPhone X (375×812)
- 비디오 영역: 375×667, 센터 정렬 (top:78, 5.5px Y오프셋)
- 현재 버전: v2 (`media-player-v2.html`)
- Figma 원본: `dPFnMVwLSfOqV5aYMSNiu0` (만료) → temp: `t4ZFyAjmJAlg2Cpymu0PHM`

---

## 파일 목록
| 파일 | 설명 |
|------|------|
| `media-player.html` | 현재 작업 파일 |
| `media-player-v1.html` | v1 백업 |
| `media-player-v2.html` | v2 백업 (현재 최신) |
| `progress-log.md` | 상세 작업 로그 |
| `handoff.md` | 이 문서 |

---

## UI 상태 머신

```
UI_ON_BOTTOM (최초 진입)
  ├─ 싱글탭 → UI_OFF
  └─ 3초 경과 → UI_OFF

UI_OFF
  └─ 싱글탭 → UI_ON (3초 타이머 시작)

UI_ON
  ├─ 싱글탭 → UI_OFF
  ├─ 3초 경과 → UI_OFF
  └─ Pause 버튼 → PAUSED

PAUSED
  ├─ 싱글탭 → UI_OFF
  └─ Play 버튼 → UI_ON (3초 타이머 시작)

[모든 상태] 더블탭 → ±10초 스킵 + 제스처 피드백 + 즉시 UI_OFF
```

---

## 인터랙션 상세

### 탭 감지
- 싱글/더블탭 구분: 300ms threshold
- 더블탭 시: 화면 좌반 = back, 우반 = forward

### 제스처 피드백 (더블탭)
- **오버레이**: 솔리드 원형 rgba(255,255,255,0.20), 334×663
  - forward: left:208, top:0 (미디어 기준)
  - back: left:-167, top:0 (미디어 기준)
  - 애니메이션: scale 1→1.2→1, opacity 0→1→0, 0.6s ease-out
  - 미디어 영역(375×667) overflow:hidden으로 마스킹
- **화살표**: 3개 순차 (delay 0/0.2/0.4s), fade-in-out 0.6s
- **텍스트 "10초"**: fade-in 0.3s → fade-out 0.3s (delay 0.7s)

### 사운드
- ON ↔ OFF 2상태 토글 (MUTE 제거됨)

### 프로그레스바
- Skip 시 transition 없이 즉시 반영 (skipJump 플래그)
- 드래그 시 transition 없음
- 일반 재생 시 width .15s linear

---

## 아이콘 사이즈 & 배치

### Play/Pause (67×67 영역)
```
Pause (대칭):
  outer inset: top:18.28% right:28.36% bottom:18.28% left:28.36%
  inner inset: -9.88% -14.49%
  → SVG 37.40×50.90

Play (광학 보정 - 오른쪽 시프트):
  outer inset: top:17.16% right:18.72% bottom:17.16% left:28.51%
  inner inset: top:-5.27% right:-6.04% bottom:-5.27% left:-10.83%
  → SVG 41.32×48.64
```
- 프리렌더링 + opacity 토글 (깜빡임 없음)

### Sound (24×24 영역)
```
ON:  20.75×18.04  (left:1.63 top:2.98)
OFF: 24×24        (full)
```
- 프리렌더링 + opacity 토글

### Skip (40×40)
- outer inset: 9.25%, inner inset: -5.56%
- back = rotate(180deg) scaleY(-1)

---

## Figma 에셋 URL (7일 한정)
```javascript
const A={
  video:"https://www.figma.com/api/mcp/asset/99a9b81c-b75d-4fbc-ba79-df2df4f1921a",
  soundOn:"https://www.figma.com/api/mcp/asset/629f7104-0388-4d8d-9fad-215ba07a2d64",
  soundOff:"https://www.figma.com/api/mcp/asset/ab5d4cf6-9614-4f01-a1e3-158682a42505",
  soundMuteSpeaker:"https://www.figma.com/api/mcp/asset/ff89d62a-826a-46fd-912b-e44a13c2e213",
  soundMuteX:"https://www.figma.com/api/mcp/asset/9b416eed-cec7-4968-a1aa-f0f09b365ad9",
  skipBackUnion:"https://www.figma.com/api/mcp/asset/6a8c1e37-c717-4f3c-9669-0617cb2c3aee",
  skipBackText:"https://www.figma.com/api/mcp/asset/751dab11-9676-4a41-bbd1-db3030a56feb",
  skipFwdUnion:"https://www.figma.com/api/mcp/asset/2f5bb13f-5523-417e-bff4-79462322f292",
  pauseIcon:"https://www.figma.com/api/mcp/asset/004c5409-2ddb-4b32-b41f-1320cecb0a5f",
  playIcon:"https://www.figma.com/api/mcp/asset/23a8269e-c0a4-4f5b-b8ce-54cb0af008dd",
  gestureEllipse:"https://www.figma.com/api/mcp/asset/e4d4216e-dbae-43d4-8475-382ee456b7c4",
  gestureArrow:"https://www.figma.com/api/mcp/asset/cf305094-88ea-422a-9581-0029479599e4",
  closeX1:"https://www.figma.com/api/mcp/asset/f02e36e3-e4c6-41da-9a72-3df0e86ff4a7",
  closeX2:"https://www.figma.com/api/mcp/asset/45f151fc-08e8-4904-b734-ebd02a3c3b8a",
};
```

> 만료 시 Figma MCP에서 재추출 필요.
> Figma temp 파일: `t4ZFyAjmJAlg2Cpymu0PHM` (node `39:1676` = paused 상태 프레임)

---

## SVG viewBox 참고
| 아이콘 | viewBox | 비고 |
|--------|---------|------|
| pause | 37.40×50.90 | drop-shadow stdDeviation=1 |
| play | 41.32×48.64 | drop-shadow stdDeviation≈1 |
| soundOn | 20.75×18.04 | — |
| soundOff | 24×24 | 슬래시 포함 |

---

## 주요 기술 결정 & 주의사항

1. **아이콘 깜빡임 방지**: 모든 토글 아이콘(play/pause, sound)은 두 상태 모두 항상 렌더링, opacity로 전환
2. **이미지 프리로드**: `<link rel="preload" as="image">` 로 주요 아이콘 미리 로드
3. **제스처 오버레이 마스킹**: 컨테이너를 미디어 영역(left:0, top:78, 375×667)으로 한정 + overflow:hidden
4. **SVG preserveAspectRatio="none"**: Figma 에셋 SVG가 이 속성을 가짐. nested div + inset 방식으로 정확한 비율 유지
5. **광학 보정**: Play 삼각형은 시각적 무게중심이 왼쪽에 치우침. Figma에서 left:28.51% vs right:18.72%로 보정
6. **mounted 플래그**: 초기 렌더 시 CSS 애니메이션 버벅임 방지용

---

## 다음 세션 이어서 하기

1. `media-player.html` 파일을 열어달라고 요청
2. 이 `handoff.md`를 컨텍스트로 전달
3. 에셋 URL 만료 시 → Figma 파일 링크 재공유 후 에셋 재추출
