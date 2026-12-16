"""Original background music for Block Pop — a KAWAII FUTURE-BASS loop (2026-12-16).

Rule (user, all phonics games, 2026-11-22): every game's loop must differ by ear — a shared key, chord progression or
backing feel counts as "the same" even under another tune — and every loop is upbeat: "게임마다 게임에 맞게 음악이 좀
달라야해. 그리고 기본적으로 전체 음악은 신나야해." Taken: Magic Block (off-beat ukulele + marimba hook, C 128), Match
(bubble pop, E♭ 128), Eye-Catch (quiz-show swing, B♭ 144), Toy-Catch (8-bit arcade, E 150), Croco (jungle groove D 126 /
chase A minor 150), Puzzle (disco funk A 120), Run (pop-rock G 140 / dance-pop A♭ 132), Word Gacha (ska F 156), Ring Ding
Dong (its own song loop), Island (gentle).

Fit: a pastel arcade room where blocks fall, stack and pop, so a bouncy, shiny kawaii future-bass loop: G♭ major,
136 BPM, 16 bars ≈ 28.2 s. Wide supersaw chords that PUMP on every beat (side-chain — no other loop breathes like that),
supersaw pluck chords on a skippy 16th rhythm (0, ¾, 1½, 2½, 3¼ — not the off-beat chop of Magic Block / Word Gacha,
not Run's 3-3-2 stabs), a pumping sub bass, a kick on 1·2·3 that skips ahead to the "a" of 3 instead of landing on 4
(a clear pulse, but not the straight four-on-the-floor of Puzzle and Run dance; a first try with the kick on 1, a-of-2,
and-of-3 had almost no quarter pulse — onset autocorrelation 0.10 at 1 beat vs 0.36 at 1½ beats), clap + snare on 2·4,
16th hats (+ a shaker in the drop), a bright saw lead that scoops up into its notes on dotted-16th syncopations, an FM
bell doubling it an octave up in the drop, a snare roll + noise riser into the drop (bar 9) and a lighter one into the
loop point, and a "stack-stack-stack-pop!" of blocks at the ends of bars 4 and 12.
The A half climbs a step a bar and falls back (blocks stacking up and dropping); the drop is the J-pop "Marunouchi" turn
(IVmaj7–III7–vi7–v7·I7), the kawaii colour no other loop uses.
The tune is original — nothing quoted or imitated (no Korobeiniki / Tetris, no other game's music).
Checked 2026-12-16 against every other loop (~/.cache/agent-scratch/ec-bgm/allcmp.py + Run, Word Gacha): same chord per
bar ≤ 4/16 (Match), melody overlap ≤ 7 %, spectrogram similarity ≤ 0.34 (Ring Ding Dong; Run dance 0.33), seam clean.
Chords (G♭ major; C♭ and F♭ are spelled B and E for the engine):
  A = I–II–iii–IV | V–IV–iii–ii7·I7          G♭maj9 A♭ B♭m7 C♭maj7 | D♭ C♭maj7 B♭m7 A♭m7·G♭7
  B = IV–III7–vi–v7·I7 | IV–III7–vi–ii7·V7    C♭maj7 B♭7 E♭m7 D♭m7·G♭7 | C♭maj7 B♭7 E♭m7 A♭m7·D♭7
(none of I–vi–IV–V, I–V–vi–IV or their rotations such as IV–V–iii–vi; a first draft's ♭VI–♭VII–I and IV–iii–ii–I
matched Toy-Catch 7/16 and Match's B half — changed.)
Instruments, mixer, seamless-loop fold and mastering: phonics-kit tools/bgm_engine.py (only the score and this game's
own voices — supersaw, lead, FM bell, riser, pop — live here). -15.0 LUFS like the other loops.
→ assets/audio/bgm.mp3 + js/bgm-data.js (window.BP_BGM_DATA = {loop, bpm, data: base64 mp3}). Bump the page's
`bgm-data.js?v=` (md5[:8]) when it changes.

Run (from Block-Pop): /Users/jini/.local/bin/uv run --with numpy --with scipy --with pyloudnorm python tools/make_bgm.py
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path.home() / 'Documents/Jini/2026/Phonics/phonics-kit/tools'))
import bgm_engine as E  # noqa: E402

np = E.np
ROOT = pathlib.Path(__file__).resolve().parent.parent
BPM, BARS = 136, 16
CHORDS = ['Gbmaj9', 'Ab', 'Bbm7', 'Bmaj7', 'Db', 'Bmaj7', 'Bbm7', ('Abm7', 'Gb7'),
          'Bmaj7', 'Bb7', 'Ebm7', ('Dbm7', 'Gb7'), 'Bmaj7', 'Bb7', 'Ebm7', ('Abm7', 'Db7')]
TONES = {'Gbmaj9': ['Gb', 'Bb', 'Db', 'F', 'Ab'], 'Ab': ['Ab', 'C', 'Eb', 'Bb'], 'Bbm7': ['Bb', 'Db', 'F', 'Ab'],
         'Bmaj7': ['B', 'Eb', 'Gb', 'Bb'], 'Db': ['Db', 'F', 'Ab', 'Eb'], 'Abm7': ['Ab', 'B', 'Eb', 'Gb'],
         'Gb7': ['Gb', 'Bb', 'Db', 'E'], 'Bb7': ['Bb', 'D', 'F', 'Ab'], 'Ebm7': ['Eb', 'Gb', 'Bb', 'Db'],
         'Dbm7': ['Db', 'E', 'Ab', 'B'], 'Db7': ['Db', 'F', 'Ab', 'B']}
# the tune: a 2-bar call / answer on dotted-16th syncopations (0, ¾, 1½, 2, 2¾, 3½) that climbs with the chords in
# the A half; the drop answers with "da-da-di" figures (a repeated note, then down)
MEL = [
    [('Bb5', 0, .5), ('Db6', .75, .5), ('Bb5', 1.5, .5), ('Ab5', 2, .5), ('Gb5', 2.75, .5), ('F5', 3.5, .5)],
    [('Eb5', 0, .5), ('Ab5', .75, .5), ('C6', 1.5, .5), ('Bb5', 2, .5), ('Ab5', 2.75, .75)],
    [('F5', 0, .5), ('Bb5', .75, .5), ('Db6', 1.5, .5), ('F6', 2, .5), ('Eb6', 2.75, .5), ('Db6', 3.5, .5)],
    [('Eb6', 0, .5), ('Gb6', .75, .5), ('Eb6', 1.5, .5), ('Bb5', 2, 1)],
    [('Ab5', 0, .5), ('F5', .75, .5), ('Db5', 1.5, .5), ('F5', 2, .5), ('Ab5', 2.75, .5), ('Db6', 3.5, .5)],
    [('Eb6', 0, .5), ('Bb5', .75, .5), ('Gb5', 1.5, .5), ('Bb5', 2, .5), ('Eb6', 2.75, .5), ('Gb6', 3.5, .5)],
    [('F6', 0, .5), ('Db6', .75, .5), ('Bb5', 1.5, .5), ('Db6', 2, 1), ('Ab5', 3, .5), ('Bb5', 3.5, .5)],
    [('B5', 0, .5), ('Ab5', .75, .5), ('Eb5', 1.5, .5), ('Gb5', 2, .25), ('Bb5', 2.25, .25), ('Db6', 2.5, .25), ('E6', 2.75, .5)],
    [('Eb6', 0, .5), ('Eb6', .5, .25), ('Db6', .75, .5), ('Bb5', 1.5, .5), ('Gb5', 2, .5), ('Bb5', 2.75, .5), ('Db6', 3.5, .5)],
    [('D6', 0, .5), ('D6', .5, .25), ('Bb5', .75, .5), ('F5', 1.5, .5), ('Ab5', 2, .5), ('Bb5', 2.75, .5), ('D6', 3.5, .5)],
    [('Gb6', 0, .5), ('Gb6', .5, .25), ('Eb6', .75, .5), ('Db6', 1.5, .5), ('Bb5', 2, .5), ('Db6', 2.75, .5), ('Eb6', 3.5, .5)],
    [('E6', 0, .5), ('Db6', .75, .5), ('Ab5', 1.5, .5), ('Bb5', 2, .75)],
    [('Bb5', 0, .5), ('Eb6', .75, .5), ('Gb6', 1.5, .75), ('Eb6', 2.5, .25), ('Db6', 2.75, .5), ('Bb5', 3.5, .5)],
    [('D6', 0, .5), ('F6', .75, .5), ('Ab6', 1.5, .5), ('F6', 2, .5), ('D6', 2.75, .5), ('Bb5', 3.5, .5)],
    [('Gb6', 0, .5), ('Eb6', .75, .5), ('Db6', 1.5, .5), ('Bb5', 2, .5), ('Db6', 2.75, .5), ('Eb6', 3.5, .5)],
    [('Eb6', 0, .5), ('B5', .75, .5), ('Ab5', 1.5, .5), ('F5', 2, .25), ('Ab5', 2.25, .25), ('B5', 2.5, .25), ('Db6', 2.75, .5)],
]
PLUCK = (0, .75, 1.5, 2.5, 3.25)        # supersaw pluck-chord rhythm (beats)
KICK = (0, 1, 2, 2.75)                  # kick: 1·2·3 and the "a" of 3 (the pad/bass pump is on every beat)
STACK = {3: ('Gb6', 'Bb6', 'Eb7'), 11: ('Gb6', 'Bb6', 'Db7')}  # bar → blocks stack (bells on 3, 3¼, 3½), pop on 3¾
ROLL = {7: (2.0, 1.0), 15: (3.0, .45)}  # bar → (snare roll from beat, loudness): into the drop / into the loop point
assert len(MEL) == len(CHORDS) == BARS


# ── this game's voices ────────────────────────────────────────────────────────────────────────────────────────
def ssaw(f, dur, pluck=False, side=0):
    """supersaw (one side of a stereo pair: 3 detuned saws). Pad: harmonics open on the attack and settle bright;
    pluck: the top dies fast and the note decays (future-bass pluck)"""
    t = E.tt(dur + (.12 if pluck else .25))
    s = np.zeros_like(t)
    kmax = max(3, min(14, int(7000 / f)))
    for det in ((-.009, -.003, .005) if side == 0 else (-.005, .003, .009)):
        ph = 2 * np.pi * f * (1 + det) * t + E._rng.random() * 6
        for k in range(1, kmax + 1):
            a = np.exp(-t * (5 + 3.5 * k)) if pluck else .5 + .5 * np.exp(-t * (1.5 + .7 * k))
            s += ((-1) ** (k + 1) / k) * np.sin(k * ph) * a
    env = np.minimum(1, t / (.003 if pluck else .02)) * E.release(t, dur, .06 if pluck else .18)
    return s * env * (np.exp(-t / .3) if pluck else 1) / 3


def lead(f, dur):
    """kawaii lead: a sine body + saw harmonics that are bright on the attack, scooping up ~half a semitone into the note"""
    t = E.tt(dur + .1)
    ph = 2 * np.pi * np.cumsum(f * (1 - .03 * np.exp(-t / .018))) / E.SR
    s = .8 * np.sin(ph)
    for k in range(2, max(3, min(12, int(7000 / f))) + 1):
        s += .55 * ((-1) ** (k + 1) / k) * np.sin(k * ph) * (.3 + .7 * np.exp(-t * (3 + 1.5 * k)))
    return s * np.minimum(1, t / .004) * E.release(t, dur, .05)


def bell(f, dur=.3):
    """FM bell (modulator at 3.5× whose index dies fast): a glassy sparkle"""
    t = E.tt(dur + .8)
    return np.sin(2 * np.pi * f * t + 1.8 * np.exp(-t / .12) * np.sin(2 * np.pi * 3.5 * f * t)) * np.minimum(1, t / .001) * np.exp(-t / .5)


def riser(dur):
    """white-noise swell whose brightness climbs (one-pole lowpass sweeping 400 Hz → 9 kHz), cut at the downbeat"""
    t = E.tt(dur)
    x = E.noise(len(t))
    a = np.exp(-2 * np.pi * 400 * (9000 / 400) ** (t / dur) / E.SR)
    y, z = np.empty_like(x), 0.0
    for i, (ai, xi) in enumerate(zip(a.tolist(), x.tolist())):
        z = ai * z + (1 - ai) * xi
        y[i] = z
    return E.sosfilt(E._hp(300), y) * (t / dur) ** 2 * np.minimum(1, (dur - t) / .004)


def pop():
    """a block popping: a sine that drops fast in pitch + a little puff of noise"""
    t = E.tt(.16)
    f = 1500 * np.exp(-t / .018) + 420
    return (np.sin(2 * np.pi * np.cumsum(f) / E.SR) * np.exp(-t / .05)
            + .35 * E.sosfilt(E._bp(2000, 7000), E.noise(len(t))) * np.exp(-t / .01)) * np.minimum(1, t / .001)


def voicing(tones, lo):
    out = []
    for n in tones:
        m = E.midi(n + '3')
        while m < E.midi(lo):
            m += 12
        while m >= E.midi(lo) + 12:
            m -= 12
        out.append(m)
    return sorted(out)


def segments(c):
    """a bar's chord(s): [(chord, start beat, beats)]"""
    return [(c[0], 0, 2), (c[1], 2, 2)] if isinstance(c, tuple) else [(c, 0, 4)]


def render(mute=()):
    mx = E.Mix(bpm=BPM, bars=BARS, seed_n=BPM)
    N = mx.n

    def add(part, sig, t, pan=0.0, gain=1.0, send=0.0):
        if part not in mute:
            mx.add(sig, t, pan=pan, gain=gain, send=send)

    bus = {k: np.zeros(N) for k in ('padL', 'padR', 'bass')}

    def put(k, sig, t, gain):
        i = int(round(t * E.SR))
        j = min(N, i + len(sig))
        bus[k][i:j] += sig[:j - i] * gain

    for bar in range(BARS):
        B = bar >= 8
        for note, b, ln in MEL[bar]:                                   # lead (+ FM bell an octave up in the drop)
            f = E.hz(note)
            add('lead', lead(f, ln * mx.beat * .9), mx.at(bar, b), pan=.05, gain=.24, send=.22)
            if B:
                add('lead', bell(2 * f), mx.at(bar, b), pan=-.25, gain=.045, send=.3)
        for ch, b0, beats in segments(CHORDS[bar]):
            # supersaw pad (soft in A, big in the drop), pumped by the kick below
            for m in voicing(TONES[ch], 'F3') + ([voicing(TONES[ch], 'F3')[-1] + 12] if B else []):
                for side, k in ((0, 'padL'), (1, 'padR')):
                    put(k, ssaw(E.hz(m), beats * mx.beat * .97, side=side), mx.at(bar, b0), .13 if B else .06)
            # pluck chords on the skippy 16th rhythm
            for b in PLUCK:
                if b0 <= b < b0 + beats:
                    for i, m in enumerate(voicing(TONES[ch], 'Db4')):
                        add('pluck', ssaw(E.hz(m), .3 * mx.beat, pluck=True, side=i % 2), mx.at(bar, b),
                            pan=-.3 if i % 2 == 0 else .3, gain=.15 if B else .2, send=.25)
            # sub bass with the kick (root; the fifth as a pickup at the end of every other bar)
            r = E.midi(TONES[ch][0] + '2')
            r = r + 12 if r < E.midi('E2') else r - 12 if r > E.midi('Eb3') else r
            for b, ln in ((0, 2), (2, .75), (2.75, .75 if bar % 2 else 1.25)):
                if b0 <= b < b0 + beats:
                    put('bass', E.bass(E.hz(r), ln * mx.beat * .95, body=.55), mx.at(bar, b), .22)
            if bar % 2 and b0 + beats == 4:
                put('bass', E.bass(E.hz(r + 7 if r + 7 <= E.midi('Eb3') else r - 5), .45 * mx.beat, body=.55), mx.at(bar, 3.5), .18)
        # drums
        for b in KICK:
            if not (bar in ROLL and b >= ROLL[bar][0]):
                add('drums', E.kick(1.1), mx.at(bar, b), gain=.6)
        for b in (1, 3):
            if not (bar in ROLL and b >= ROLL[bar][0]):
                add('drums', E.clap(), mx.at(bar, b), pan=.05, gain=.15, send=.15)
                add('drums', E.snare(), mx.at(bar, b), gain=.07, send=.1)
        for k in range(16):
            add('drums', E.hat(), mx.at(bar, k / 4), pan=.35, gain=.03 * (1, .4, .7, .4)[k % 4])
            if B:
                add('drums', E.shaker(), mx.at(bar, k / 4), pan=-.4, gain=.018 * (.5, 1)[k % 2])
        if bar in ROLL:                                                # snare roll + riser
            b0, g = ROLL[bar]
            steps = int((4 - b0) * 4)
            for k in range(steps):
                add('drums', E.snare(), mx.at(bar, b0 + k / 4), pan=-.05, gain=g * (.03 + .09 * k / steps), send=.15)
            add('fx', riser((8 - b0 if bar == 7 else 4) * mx.beat), mx.at(bar - 1 if bar == 7 else bar, b0 if bar == 7 else 0),
                pan=0, gain=.05 * g, send=.2)
        if bar in (0, 8):
            add('drums', E.crash(), mx.at(bar, 0), pan=-.2, gain=.06, send=.1)
        if bar in STACK:                                               # stack-stack-stack-pop!
            for i, n in enumerate(STACK[bar]):
                add('fx', bell(E.hz(n)), mx.at(bar, 3 + i / 4), pan=(-.3, 0, .3)[i], gain=.07, send=.25)
            add('fx', pop(), mx.at(bar, 3.75), pan=.1, gain=.16, send=.2)

    # side-chain pump on every beat (periodic, so the folded tail ducks exactly like the loop's start)
    x = (np.arange(N) / E.SR) % mx.beat
    duck = np.minimum(1, x / .006) * np.exp(-x / (.22 * mx.beat))
    add('pad', bus['padL'] * (1 - .8 * duck), 0, pan=-.6, send=.3)
    add('pad', bus['padR'] * (1 - .8 * duck), 0, pan=.6, send=.3)
    add('bass', bus['bass'] * (1 - .55 * duck), 0)
    return mx


if __name__ == '__main__':
    mx = render()
    st = mx.render(lufs=-15.0)
    E.write(st, mx, ROOT / 'assets' / 'audio' / 'bgm.mp3', ROOT / 'js' / 'bgm-data.js', 'BP_BGM_DATA',
            'generated by tools/make_bgm.py — do not edit: the background music loop (mp3, base64)')
