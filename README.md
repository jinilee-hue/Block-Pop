# Block Pop (블록 팝) — 파닉스 낙하 블록 게임 (FPR K Lesson 1-10)

디자인 = 사용자 목업 2장(`design/ref_intro.png`, `design/ref_game.png`), 배경·로고 = 사용자 파일(`design/bg_src.png`, `design/logo_src.png`, 2026-12-16 다운로드).

## 규칙
- 16 × 12 가로형 보드, 일곱 가지 4칸 블록(SRS 회전 + 벽 차기), NEXT 3칸, 착지 위치 미리보기(점선). HOLD 없음(교체 아이템이 대신).
- 화면: SCORE·LEVEL·WORDS = 기계 위 노란 띠(로고 왼쪽), 왼쪽 = ITEMS 박스, 오른쪽 = NEXT → 조작 버튼, 시범 SKIP = 보드 아래 가운데.
- 아이템(단어를 맞게 말할 때마다 차례로 하나): BOMB 3×3 구멍 · SWAP 지금 블록↔NEXT 첫 블록 · SLOW 10초 느리게 · SWEEP 맨 아랫줄 지우기(그림은 펑) · MINI 지금 블록이 한 칸 블록으로. 키 B S T R M 또는 1~5.
- **그림 블록** = 2 × 2 블록에 그 레슨 소리 단어 그림(레슨팩 그림). 세 번째 블록마다 하나, 판 시작 때 미리 쌓인 줄에도 하나.
  그림이 걸친 줄을 지우면 그림이 **펑** — 단어 카드가 커지고 "/m/ /m/ moon"(팩 음성) → 아이가 말한다(마이크, 두 번 기회, JUMP = 건너뛰기·별 없음).
- WORDS n/N 을 채우면 LEVEL CLEAR. 블록이 꼭대기에 닿으면 판이 끝난다(감점 = 판 종료).
- 별: 맞게 말한 단어 수 / 목표(전부 3, 절반 이상 2, 그 밖 1). 클리어 + 별 2 이상 → 다음 단계.
- 단계(`STEPS`, 한 레슨에 6단계): 떨어지는 속도 1.0 → 0.53초/칸, 목표 단어 4 → 6, 미리 쌓인 줄 2 → 4.
  6단계 다음은 다음 레슨 1단계. 두 판 연속 못 깨면 한 단계 내려감. 레벨은 고르지 않는다(파닉스 공통 규칙).
- 첫 판(방문마다 한 번) = 시범: 손이 ▶·⤓ 를 눌러 그림 블록을 빈칸에 넣고, 두 줄·그림 두 개가 터지는 걸 보여 준다(SKIP).
- 손을 5초 놓으면 힌트(놓을 자리 분홍 테두리 + 손, 판마다 음성 한 번).
- 효과 = 사용자 인트로 영상(Downloads `gemini_generated_video_0dce9c1f.mp4`) 참고, `js/fx.js`:
  타이틀 = 로고 팡(솜구름 퍼프·통통한 별·빛줄기) → 오락기가 바닥에서 튀어 오름 → 화면 = 10칸 판 클로즈업이 혼자 플레이(`js/attract.js`: 조각이 로고 밑에서 떨어지며 돌고 미끄러져 자리 잡기, 착지 찌그러짐·먼지, 줄 번쩍·팝·별, 윗줄 통통 내려앉기, 꽉 차면 줄마다 터지고 다시) → START 팝(화면 아래, 로고와 함께 가운데 쪽) + 양옆 폭죽 → 가끔 폭죽, 반짝이 별.
  게임 = 줄 지우기 별·색종이, 그림 팝 퍼프·별·빛줄기, 바로 내리기 먼지, LEVEL CLEAR 보드 둘레 폭죽, 결과(별 2개 이상) 폭죽.

## 조작
- 키보드: ← → 이동, ↑ / X 회전, Z 반대 회전, ↓ 천천히, Space 바로 내리기, B S T R M 또는 1~5 아이템, P / Esc 일시정지, 타이틀에서 Enter = START.
- 터치: 오른쪽 아래 조작 버튼(회전 핑크 · ◀ ▼ ▶, 누르고 있으면 반복), 보드 탭 = 회전, 좌우로 끌기 = 이동, 아래로 끌기 = 천천히, 아래로 휙 = 바로 내리기, 왼쪽 ITEMS 버튼 탭 = 아이템.
- 상단: 타이틀 = 키(phonics-api) · 언어 토글(국기, 튜터 음성만 바뀜) · 소리 · 나가기, 게임 = 소리 · 나가기(일시정지 버튼 없음 — P / Esc, 탭 전환 시 자동 정지).
- 기계 위 노란 띠 = LEVEL(왼쪽) · 로고 · SCORE · WORDS(오른쪽), 아이콘은 사용자 그림(`tools/cut_hud_icons.py`).

## 실행
`실행.command` 더블클릭, 또는 `python3 tools/serve.py` → http://127.0.0.1:5461/ (마이크는 http(s)에서만).
URL: `?lesson=1…10`(레슨 링크) `&step=1…6`(QA) `?nodemo=1`(시범 생략) `?fake=1`(마이크 대신 `__bp.fake.push('ok'|'unclear'|'silence')`) `?fast=1` `?log=1` `?debug`.

## 발음 판정 (파닉스 공통)
phonics-api(analyze + kit `judge`, 키는 설정 버튼)가 먼저이고 그 판정이 최종. 서버가 못 할 때만 기기 안 whisper(`stt/`).
판정할 수 없으면 말하기를 건너뛰고 별 없음. `js/phonics-api.js`·`js/phonics-progress.js` = phonics-kit 사본, `js/mic.js`·`js/stt*.js`·`stt/`·`js/fx.js` = Phonics Puzzle 사본.
공통 기록 `phonics.progress` 의 게임 id `block-pop`, 자체 저장 `bp.level.v1` = {lesson, step, poor}.

## 파일
| 파일 | 역할 |
|---|---|
| `js/tetris.js` | 보드 로직(모양·회전·벽 차기·줄 지우기·그림 블록·미리 쌓인 줄·힌트용 자리 찾기) |
| `js/blocks.js` | 젤리 블록·그림 블록·빈 칸 그리기(CSS 변수 색) |
| `js/game.js` | 타이틀·시범·진행·입력·단어 카드·판정·결과·레벨 |
| `js/attract.js` | 타이틀 화면의 클로즈업 판(혼자 플레이: 간단한 자리 고르기 + 셋 중 잘 맞는 조각, 떨어짐·회전·착지·줄 지우기 모션) |
| `js/audio.js` | 음성·효과음·배경음(Puzzle audio.js 변형) |
| `js/mashup3d.js` | 타이틀 로고 뒤 터짐 = Word Mashup 3D 충돌 파티클 사본(구름·연기·빛줄기·3D 별, 색 구슬 없음). `js/vendor/three.*.min.js` = three.js r180. WebGL 없으면 `js/fx.js` 2D 로고 팡 |

## 생성물 (손으로 고치지 말 것)
- `assets/img/hud_flag|star|bubble.webp` ← `uv run --with pillow --with numpy --with scipy python tools/cut_hud_icons.py` (design/hud_*_src.png = 사용자 Gemini 아이콘)
- `assets/img/bg.webp`·`logo.webp`·`hand.webp` ← `uv run --with pillow --with numpy --with scipy python tools/build_art.py` (배경의 Gemini ✦ 역합성 제거, 로고 잡티 제거)
- `js/words.js`, `assets/words/*.webp` ← `uv run --with pillow --with numpy python tools/build_words.py` (L1 m 18단어 + kit `lessons.py` L2-10, 98장)
- `js/voice.js`, `assets/voice/*.mp3` ← `uv run --with numpy python tools/build_voice.py` (팩 음성 + 튜터 대사 EN/KO 17쌍, 되읽기 검사)
- `js/bgm-data.js`, `assets/audio/bgm.mp3` ← `uv run --with numpy --with scipy --with pyloudnorm python tools/make_bgm.py` (카와이 일렉트로팝 G♭ 136BPM 28초)

## QA (Playwright 1.62)
`uv run --with playwright==1.62.0 python tools/qa/shot.py <out>` (타이틀→시범→플레이→팝→결과) · `tools/qa/states.py` (시범 손·말하기·4:3·16:9) · `tools/qa/over.py` (일시정지·꽉 참·다음 판)
