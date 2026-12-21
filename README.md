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

## Quickstart

```bash
npm install
node bin/haraka.mjs doctor
node bin/haraka.mjs render examples/demo/script.json
```

Output: `examples/demo/out/demo.mp4`.

To start a film:

```bash
node bin/haraka.mjs new my-film --topic "why nobody watches your promo"
```

That writes `films/my-film/script.json` with the five beats stubbed. Write the
words (see `docs/writing-layer.md`), then render. The render refuses to start if
the words do not do their job.

## The gates

Every check below fails the build. `node bin/haraka.mjs prove` breaks each one on
purpose and asserts that it fires.

| gate | what it catches | why it matters |
|---|---|---|
| `direction` | Arabic text whose computed `direction` is not `rtl` | punctuation and numbers jump to the wrong end of the line |
| `negative-letter-spacing` | any negative `letter-spacing` on Arabic | pulls joined letters apart, the word stops being a word |
| `line-height` | ratio below 1.5 | marks above and below the baseline clip into the next line |
| `font-fallback` | a font stack with one family | digits and punctuation drift to another face mid-sentence |
| `font-loaded` | a declared family that never loaded | silent fallback, the whole film is in the wrong typeface |
| `presentation-forms` | pre-shaped characters (U+FB50 to U+FEFF) | the shaper shapes them a second time |
| `numerals` | digits that disagree with the film's declared policy | ٣٧٥ and 375 in the same film |
| `fragmentation` | Arabic split into one span per letter | joining is per text run, so letters come out disconnected |
| `safe-area/overflow` | any text box outside the platform safe area | the title sits under the caption or the app header |
| `writing/*` | hook, question, example and turn, plus length and pacing | a correct film nobody watches is still a failed film |

The safe-area and Arabic checks run on the live page at the moments a viewer
actually sees: the settled part of every beat, not the idle document.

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

Proven here, on this machine: the pipeline end to end, the gates blocking twelve
rules, a 1080x1920 render, the audio mix and its ducking depth.

Not proven here: a live Gemini TTS call. That needs `GEMINI_API_KEY`; the code
path is written and the mixer is measured, but no key was available when this was
built. Everything else runs without it.

## License

MIT. Fonts: Alexandria, SIL Open Font License, subset and inlined.
