# Running a voice pass

One pass answers one question: does anything available today beat the champion
on the frozen line. `README.md` owns the eight-dimension rubric; this file owns
the procedure around it, and the measured half that does not need ears.

## The two halves

**Measured (no ears).** `measure.py` reads the audio file and reports duration,
words per minute overall and per speaking time, pause count and placement,
mean/peak level, flat factor, and whether it clips. These numbers are
reproducible by anyone with the WAV, so they belong in the repo.

**Heard (ears).** jeem, thaa, dhal, qaf, pausing, rhythm, register, latin_term.
An agent can measure a waveform but cannot hear a ج. These eight scores come
from a person listening to `voice/samples/<model>__<voice>.wav`, ideally blind
to the label. Until someone listens, every score stays `null` — a filled-in
score with no listener behind it is worse than a blank one.

## Steps

1. Generate the frozen line. Same text, same instruction string, one clip per
   model+voice. `node bin/haraka.mjs voice-test --model <m> --voice <v>`, or the
   provider's own path when it is not Gemini.
2. Measure it: `python3 voice/measure.py --line voice/test-line.txt <file>`.
3. Gate it (G1 complete, G2 no clipping, G3 pace 120-190 wpm). A gate failure
   disqualifies the entry whatever it sounds like.
4. Blind it: shuffle the candidates, name them A, B, C…, keep the key out of
   sight of the listener.
5. Listen once and fill the eight scores. One line of notes: what specifically
   failed.
6. Append the run to `voice/leaderboard.json`. Replace `champion` only by 2 or
   more points on 40, or when the champion regresses on a re-test.
7. Say nothing to Mohamed unless a candidate wins, or a model ships genuine
   Egyptian support. Silence on a quiet pass is the correct output.

## What the machine half already established (2026-12-21)

- **Every Gemini TTS clip peaks at exactly 0 dBFS** with a flat factor of
  10-14, i.e. it is limited and clipping. `VOICE_TRIM_DB = -1` in the render
  chain exists because of this measurement.
- **Charon is more segmented than it looks**: same total length as Sadaltager
  (22.5s vs 22.3s) but 12 pauses instead of 9, so its speech runs at 211 wpm
  between stops. That is a different listening experience from a slower voice,
  not the same one.
- **Microsoft's free ar-EG voice fails the pace gate**: 32.4s for the line,
  101.9 wpm, 45% longer than Sadaltager. Free, clean, and unusable for video
  at that pace.

## Claims are not evidence

A model card's own WER, a vendor's language count, and "supports Arabic" are
recorded as claims. They become evidence only when we generate the frozen line
and measure it. TokenAI's "WER - Egyptian Whisper" figure is their measurement
on their test set, and we cannot reproduce it here, so it stays a claim.

## Licence travels with the score

`can_test` and `can_ship` are different questions. A non-commercial model can
be measured and cannot go into a public video. Write both down at the time of
the run, not when someone tries to ship it.
