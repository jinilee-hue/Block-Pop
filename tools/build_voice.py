"""Voice clips for Block Pop -> assets/voice/*.mp3 + js/voice.js ({key: [file, start s, gain, dur s]}, applied at playback)
- WORDS (js/words.js, Lessons 1-10) and each lesson's LETTER SOUND (s:m, s:a … s:d): the lesson packs' own recordings
  (phonics-kit lessonpack / lessons), trimmed and levelled.
- TUTOR LINES (EN t:* + KO k:*): phonics-api TTS in the phonics games' one tutor voice (phonics-kit tts_voice.tutor:
  English = Ava Multilingual shaped to the old 'aiden', Korean = ko-KR-SunHi HD +5 % via SSML), every take read back
  with whisper and retaken until heard right (phonics-kit tutor_takes.best; the TTS cache is shared, so a line worded
  like another game's is that game's take). Needs ~/.config/phonics-api/key and the video-vision venv.
Korean lines follow the phonics tone rule (2026-12-02): '~해 볼까?', no bare commands; and no '~해 봐!' either
(user 2026-12-16 "어투가 ~해봐 이런건 좀 어색하지 않아? 아이들 친화적인 말투로"): '~해 볼까?' / '~해 볼래?' / '~해 줄래?' / '~하면 돼!'.
uv run --with numpy python tools/build_voice.py               (everything)
uv run --with numpy python tools/build_voice.py --keep-tutor  (words + letter sounds only)
"""
import json, pathlib, subprocess, sys
import numpy as np
sys.path.insert(0, str(pathlib.Path.home() / 'Documents/Jini/2026/Phonics/phonics-kit/tools'))
import lessonpack, lessons  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'voice'
SR = 24000
FR = int(SR * .01)
LEAD, TAIL = .10, .25
WJ = json.loads((ROOT / 'js/words.js').read_text(encoding='utf-8').split('=', 1)[1].rstrip().rstrip(';'))
KEEP_TUTOR = '--keep-tutor' in sys.argv

LINES = {
    'hello': "Let's play Block Pop!",
    'howto': 'Move and turn the block. Fill a whole line!',
    'howto2': 'When a picture block pops, say the word!',
    'tryit': "Now it's your turn!",
    'sayit': 'Your turn! Say it!',
    'again': 'One more time!',
    'great1': 'Great job!',
    'great2': 'You got it!',
    'great3': 'Wonderful!',
    'goodtry': "That's okay! Let's keep going!",
    'jump': 'Too tricky? Tap the jump button!',
    'hint': 'Put the block in the empty spot!',
    'full': 'Oops! The blocks are full!',
    'level': 'Level clear!',
    'allclear': 'Amazing! You popped every word!',
    'micask': 'Turn on the microphone so I can hear you!',
    'pressstart': 'Tap start to play!',
    'item': 'You got an item! Tap it to use it!',
}
LINES_KO = {
    'hello': '우리 같이 블록 팝 해 볼까?',
    'howto': '블록을 옮기고 돌려서 한 줄을 꽉 채워 볼까?',
    'howto2': '그림 블록이 펑 터지면 그 단어를 말해 볼까?',
    'tryit': '이번엔 직접 해 볼래?',
    'sayit': '이제 소리 내서 말해 볼까?',   # ('네 차례' is heard as '내 차례' — my turn)
    'again': '한 번 더 말해 볼까?',
    'great1': '잘했어!',
    'great2': '맞았어!',
    'great3': '바로 그거야!',
    'goodtry': '괜찮아! 다음엔 더 잘할 수 있을 거야!',
    'jump': '어려우면 점프 버튼을 눌러서 넘어가도 돼!',
    'hint': '빈 곳에 블록을 쏙 넣어 볼까?',
    'full': '앗, 블록이 꽉 찼어!',
    'level': '야호! 통과했어!',
    'allclear': '우와! 단어를 전부 다 터뜨렸어!',
    'micask': '목소리를 들을 수 있게 마이크를 켜 줄래?',
    'pressstart': '시작 버튼을 눌러 볼까?',
    'item': '아이템을 얻었어! 눌러서 써 볼까?',
}
assert set(LINES) == set(LINES_KO), set(LINES) ^ set(LINES_KO)


def decode(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def speech(x, floor_db):
    n = len(x) // FR
    rms = np.sqrt((x[:n * FR].reshape(n, FR) ** 2).mean(1) + 1e-12)
    return rms, np.nonzero(rms > rms.max() * 10 ** (floor_db / 20))[0]


def trim(raw, dst, target_db=-18, floor_db=-40):
    _, act = speech(decode(raw), floor_db)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-t', f'{(act[-1] + 1) * FR / SR + TAIL:.3f}',
                    '-ac', '1', '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', str(dst)], check=True)
    y = decode(dst)
    rms, act = speech(y, floor_db)
    voiced = rms[act[0]:act[-1] + 1]
    loud = np.sqrt((voiced[voiced > voiced.max() * .1] ** 2).mean())
    g = min(10 ** (target_db / 20) / loud, 10 ** (-1 / 20) / np.abs(y).max())
    start = max(0., act[0] * FR / SR - LEAD)
    return [round(start, 3), round(float(g), 3), round(len(y) / SR - start, 3)]


OUT.mkdir(parents=True, exist_ok=True)
for f in OUT.glob('*.mp3'):
    if not (KEEP_TUTOR and f.name[:2] in ('t_', 'k_')):
        f.unlink()
clips = {}
pk = lessonpack.load(lessonpack.pack_dir('FP.K.U1L1'))
for L in WJ['lessons']:
    src = ({w: e['audio'] for w, e in pk['words'].items()} if L['n'] == 1
           else {e['w']: e['audio'] for e in lessons.lesson(L['n'])['targets']})
    for x in L['words']:
        if f"w:{x['w']}" not in clips:
            dst = OUT / f"w_{x['w']}.mp3"
            clips[f"w:{x['w']}"] = [dst.name, *trim(src[x['w']], dst)]
    if 's:' + L['sound'] not in clips:
        dst = OUT / f"s_{L['sound']}.mp3"
        ph = pk['sound']['audio'] if L['n'] == 1 else lessons.lesson(L['n'])['phoneme']
        clips['s:' + L['sound']] = [dst.name, *trim(ph, dst)]
    print(f"L{L['n']} /{L['sound']}/ {len(L['words'])} words")
import tts_voice  # noqa: E402
if KEEP_TUTOR:
    old = json.loads((ROOT / 'js/voice.js').read_text(encoding='utf-8').split('=', 1)[1].rstrip().rstrip(';'))
    if old['lines'] != LINES or old['lines_ko'] != LINES_KO:
        raise SystemExit('--keep-tutor: the tutor lines changed — run the full build')
    clips.update({k: v for k, v in old['clips'].items() if k[:2] in ('t:', 'k:')})
else:
    import tutor_takes  # noqa: E402
    got, never = tutor_takes.best([(f't:{k}', t, 'en') for k, t in LINES.items()] + [(f'k:{k}', t, 'ko') for k, t in LINES_KO.items()])
    if never:
        print('never heard right (kept take 1 — check by ear):', never)
    for pre, table in (('t', LINES), ('k', LINES_KO)):
        for k in table:
            dst = OUT / f'{pre}_{k}.mp3'
            clips[f'{pre}:{k}'] = [dst.name, *trim(got[f'{pre}:{k}'], dst, target_db=-17, floor_db=-50)]
(ROOT / 'js/voice.js').write_text('/* generated by tools/build_voice.py — do not edit */\nwindow.BP_VOICE = '
                                  + json.dumps({'voice': tts_voice.TUTOR_VOICE, 'engine': 'phonics-api', 'clips': clips,
                                                'lines': LINES, 'lines_ko': LINES_KO}, ensure_ascii=False) + ';\n', encoding='utf-8')
print(len(clips), 'clips', sum((OUT / v[0]).stat().st_size for v in clips.values()) // 1024, 'KB')
