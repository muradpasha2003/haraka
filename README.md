# حركة · haraka

Arabic-first motion graphics for agents. One topic in, one correct 9:16 MP4 out.

Most motion-graphics tools assume Latin text and left-to-right layout. Arabic
needs joined letters, right-to-left runs, a font with real Arabic forms, and a
line height that leaves room for the marks above and below the baseline. Get any
of those wrong and the render still succeeds, which is the problem: a broken
Arabic frame looks like a finished frame to everything except a person reading it.

haraka puts those rules in front of the renderer. Every rule is a check that
fails the build and names itself. Nothing renders while a check fails.

## What it does

```
topic  ->  script.json  ->  HTML scenes  ->  frames  ->  MP4
                              |               |
                          gates here      and here, on the live layout
```

No video model, no screen recorder, no GUI. A scene is a web page, the renderer
seeks it to an exact millisecond per frame and screenshots it, ffmpeg encodes the
frames. A 14.6 second 1080x1920 film is 438 frames and renders in about 40
seconds on one core, identically on every run.

## Read next

- [SKILL.md](SKILL.md): the cold-start procedure an agent follows
- [docs/arabic.md](docs/arabic.md): the six ways Arabic breaks on screen
- [docs/writing-layer.md](docs/writing-layer.md): hook, question, example, turn
- [docs/comparison.md](docs/comparison.md): what Remotion Skills and Motion Canvas do that we do not
- [LEARNINGS.md](LEARNINGS.md): every defect, dated, with what fixed it
- [voice/README.md](voice/README.md): the Egyptian voice leaderboard
- [examples/demo/script.json](examples/demo/script.json): a real film, kept as the fixture that fails

## Requirements

- Node 20 or newer
- ffmpeg on the path
- Google Chrome (the renderer drives it through playwright-core)
- `GEMINI_API_KEY` for voice. Without it everything renders except the spoken
  lines, and the build refuses a beat that promises audio it cannot produce.
  The key is a Google AI Studio key for the Gemini API; set it in the
  environment, never in the repo.

## Quickstart

```bash
npm install
node bin/haraka.mjs doctor
export GEMINI_API_KEY=...            # only needed for the voice
node bin/haraka.mjs audio examples/demo/script.json
node bin/haraka.mjs render examples/demo/script.json
```

`npm test` runs the whole check set the way CI does: frontmatter parsing, all
21 gate-breakage cases, the demo build, the audio duck measurement, and a check
that this README's numbers match what the build actually enforces.

Output: `examples/demo/out/demo.mp4`.

To start a film:

```bash
node bin/haraka.mjs new my-film --topic "why nobody watches your promo"
```

That writes `films/my-film/script.json` with the five beats stubbed. Write the
words (see `docs/writing-layer.md`), then render. The render refuses to start if
the words do not do their job.

## The gates

Every check below fails the build: 35 rules in total. `node bin/haraka.mjs prove`
breaks 21 of them on purpose and asserts that each one fires, and a test keeps
this page honest so neither number can drift from the code.

**Arabic, measured on the live page**

| rule | catches |
|---|---|
| `direction` | Arabic whose computed `direction` is not `rtl` |
| `negative-letter-spacing` | negative `letter-spacing`, which pulls joins apart |
| `line-height` | a ratio below 1.5, where marks clip into the next line |
| `font-fallback` | a font stack with no Latin fallback |
| `font-loaded` | a declared family that never loaded |
| `presentation-forms` | pre-shaped characters, shaped a second time |
| `numerals` | digits that disagree with the film's declared policy |
| `fragmentation` | Arabic split into one span per letter |
| `safe-area/overflow` | any text box outside the platform safe area |

**Writing and structure, from the spec**

| rule | catches |
|---|---|
| `writing/hook-first` | a first beat that is not the hook |
| `writing/missing-question` | no question beat |
| `writing/turn-last` | a film that does not end on the turn |
| `writing/line-length` | a line past the readable ceiling |
| `writing/number-mismatch` | a figure on screen the voice does not say |
| `writing/number-unspoken` | a figure on screen with no spoken form declared |
| `writing/hook-no-self` | a hook about us, or opening on a greeting |
| `writing/hook-word-count` | a hook past seven words |
| `writing/brand-twice` | a brand that appears once, late, or too much |
| `writing/cta-spoken` | no spoken call to action |
| `writing/length-default` | past 32s without a stated reason |
| `writing/sentence-length` | a breath past 12 words, or pace outside 120-180 wpm |

**Motion, measured on pixels**

| rule | catches |
|---|---|
| `motion/opening` | no motion inside a beat's first 500ms |
| `motion/frame-zero` | an empty first frame, measured against a ground frame |
| `motion/static-hold` | a text card held past twice its read time (cap 6s), or footage held past 3s |
| `motion/beat-has-image` | type alone on any beat but the turn |
| `motion/text-hold` | a line visible for less than 1.2s or more than 3s |
| `motion/caption-onset` | a caption more than 120ms from the voice onset |

**Audio, measured on the mix**

| rule | catches |
|---|---|
| `audio/missing-voice` | a beat that promises a spoken line with no audio behind it |
| `audio/true-peak` | a master above -1.0 dBTP |
| `audio/loudness-range` | LRA outside 4-8 LU |
| `audio/mono-check` | a mix that moves more than 1 LU when summed to mono |
| `audio/bass-roll` | music below 150 Hz not attenuated by 6 dB |

**Release, checked before a film ships**

| rule | catches |
|---|---|
| `audio/phone-test` | no recorded phone-speaker listen |
| `data/variant-set` | fewer than three hooks over one body |
| `data/four-metrics` | no metrics.json with the four numbers |

## Audio

```bash
export GEMINI_API_KEY=...
node bin/haraka.mjs audio examples/demo/script.json   # voice per beat + music, ducked
node bin/haraka.mjs render examples/demo/script.json  # muxes out/audio.m4a
```

The voice is Gemini TTS in Egyptian Arabic. Default voice is `Sadaltager`, with
`Zubenelgenubi` and `Charon` as alternates. Music is ducked under the voice with
a sidechain compressor, not a static dip, and the result is normalised to -14
LUFS. The voice bus carries a fixed -1 dB trim because Gemini TTS clips arrive at
exactly 0 dBFS (see `LEARNINGS.md`).

The default voice is a measurement, not a preference. `voice/leaderboard.json`
holds the current champion and every scored run, `voice/test-line.txt` is the
frozen Egyptian line every model is scored on, and `voice/README.md` documents
the eight dimensions. When a new model appears, score it instead of guessing.

## Layout

```
bin/haraka.mjs        CLI: doctor, new, build, render, audio, voice-test, prove
src/scene.mjs         spec -> one self-contained HTML page (fonts inlined)
src/render.mjs        chromium frames, gates on the live page, ffmpeg encode
src/runtime/          in-page timeline: every frame is a seek, never playback
src/gates/            arabic, safe area, writing layer
src/audio/            Gemini TTS, PCM to WAV, voice track, ducking mix
templates/            title, list, counter, quote (parameterised, themed)
docs/                 arabic.md, writing-layer.md
voice/                test line, leaderboard, samples
LEARNINGS.md          one dated entry per thing that broke and what fixed it
```

## What is proven, and what is not

Proven, by running it: the pipeline end to end, 35 gates in the build with 21 of them broken on purpose to prove they fire,
a 1080x1920 render, the voice trim, the ducking depth, and the mix levels. CI
runs the same checks on a clean runner on every push.

Proven against a stub of the Gemini endpoint (`test/audio-stub.mjs`): the
synthesiser itself. The test stands a local server in front of `haraka audio`
with the same request and response shape, then asserts the request the code
sends, the WAV it writes, the 1 dB trim, the duck under the line, and a
broadcast-level mix. That proves the code path; only a live request can prove
Gemini accepts it.

Read that carefully before quoting it: the stub proves our side of the wire and
nothing on Google's. It does not prove that the API accepts the request, that a
key is valid, that the quota allows it, or that the audio that comes back is the
right Arabic. Those need one live call with a real key, and until that call is
made the live path is unproven.

Proven, but not by haraka itself: the audio in the demo film. Its five spoken
lines were generated with Gemini TTS outside this repo and dropped in with
`--voice-dir`, because no `GEMINI_API_KEY` was available in the environment where
the repo was built. `src/audio/tts.mjs` is the same request path, written against
the same model and voices, but it has not been executed against the live API from
inside haraka. Until someone runs `haraka audio` with a key and gets a finished
film, treat the TTS call as unexercised code and the demo's audio as evidence of
the mixer, not of the synthesiser.

Not proven at all: anything about how a film performs once it is posted. The
writing layer is built from one teardown, not from a sample.

## Closing the last gap

One call is still unproven: the live request. It takes a key and two commands.

1. Make a key at https://aistudio.google.com/apikey. The free tier is enough:
   Gemini 2.5 Flash TTS is listed as free of charge for input and output, and no
   billing account is needed. Free-tier prompts are used to improve Google's
   products, so treat the key as one for public content only.

2. Export it into the shell that runs haraka. Do not commit it, and do not paste
   it into an issue:

   ```sh
   export GEMINI_API_KEY='...'
   ```

3. Prove the call on the fixed test line before spending a film on it:

   ```sh
   node bin/haraka.mjs voice-test --voice Sadaltager
   ```

   Success prints
   `✓ sample: voice/samples/gemini-2.5-flash-preview-tts__Sadaltager__<stamp>.wav`
   and leaves a WAV that is 24 kHz mono 16-bit and a few seconds long. Listen to
   it before you trust it: a silent file means the call went through and the
   audio did not.

4. Then a whole film's audio:

   ```sh
   node bin/haraka.mjs audio films/<slug>/script.json
   ```

   Success prints

   ```
   ✓ audio · N lines · voice Sadaltager · ducked under music
     .../out/audio.m4a · mean -1x dB · peak -1.5 dB or lower
   ```

   and writes one WAV per spoken beat under `out/voice/`, plus `out/audio.m4a`.

When it fails, the error says which failure it is and nothing is written:

- `Gemini TTS 429:` rate limit or quota. Google's free tier allows 100,000
  tokens per minute for this model; the per-day cap and the exact RPM for your
  project are on the rate-limits page and in AI Studio. Wait for the window to
  reset (daily quotas reset at midnight Pacific) instead of retrying in a loop.
- `Gemini TTS 400 ... API_KEY_INVALID` the key is wrong or has been revoked.
- `Gemini TTS 403` the key's project cannot use this model.
- `Gemini TTS 404` the model name has moved; score the replacement with
  `haraka voice-test` and update `MODEL` in `src/audio/tts.mjs`.
- `GEMINI_API_KEY is not set` the export did not reach the process.

`haraka doctor` prints whether the key reached the process. Check that line
first when a run behaves as if no key exists.

## License

MIT. Fonts: Alexandria, SIL Open Font License, subset and inlined.
