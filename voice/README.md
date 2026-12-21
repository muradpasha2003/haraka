# The voice leaderboard

The default voice is a measurement, not a preference. Models change every few
weeks, so the skill holds a fixed Egyptian test line and a scoring sheet, and any
new model is scored against the current champion instead of judged by ear.

## Run a test

```bash
export GEMINI_API_KEY=...
node bin/haraka.mjs voice-test --model gemini-2.5-flash-preview-tts --voice Sadaltager
```

That writes `voice/samples/<model>__<voice>.wav` and prints a scorecard stub.
Listen once, score it, append it to `runs` in `voice/leaderboard.json`. If the
total beats the champion's, move `champion` to the new entry and say what
changed.

## The fixed line

`voice/test-line.txt` — one paragraph of Egyptian Arabic that forces the hard
sounds and one Latin technical term mid-sentence. Do not edit it to flatter a
model; a line that changes between runs makes the scores incomparable.

## Scoring sheet

Eight dimensions, 0–5 each, 40 total. Score what separates models in Egyptian,
not general pleasantness.

| key | what to listen for | 0 | 5 |
|---|---|---|---|
| `jeem` | ج — Egyptian "g" (جميل = "gamiil"), not MSA "j" | MSA j | native g |
| `thaa` | ث — "s" (تلاتة), not "th" | "th" | native s |
| `dhal` | ذ — "z" (اللي زيّ), not "dh" | "dh" | native z |
| `qaf` | ق — glottal stop in casual words (قال = "al"), qaf in formal ones | always qaf | correct mix |
| `pausing` | pauses land at clause ends, not mid-phrase | random | natural |
| `rhythm` | sentence-level stress, not word-by-word reading | robotic | conversational |
| `register` | dialect, not MSA with an accent | MSA | عامية |
| `latin_term` | a Latin term mid-sentence (API, GitHub) does not break the flow or switch the whole sentence to English | breaks | seamless |

`total` is the sum. Keep `notes` to one line: what specifically failed.

## Alternates

`Sadaltager` (عم/مدرس, heavier and slower) is the default. `Zubenelgenubi`
(صاحبك بيشرحلك, faster and closer) and `Charon` (إكسبلينر, clearer and calmer)
are kept as alternates per film register — a serious explainer may want Charon
even if Sadaltager wins the sheet. The leaderboard ranks models; register picks
among voices.
