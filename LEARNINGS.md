# LEARNINGS

One entry per thing that broke, dated, with what it looked like and what fixed
it. This file is the point of the repo: the code is replaceable, this is not.

**The honest state, 2026-12-21.** The first evening produced five defects and the
build caught none of them. A silent ending, a number on screen that contradicted
its own voice line, a dangling dash, a counter that stalled, a subtitle that
arrived early: every one was found by a person looking at pixels or by measuring
audio. The gates catch what we already knew to look for. They will keep missing
what we have not learned yet, and the only fix is to look at the output every
time and write down what we see. A gate added after the fact is worth having. It
is not evidence that the next film is correct.

---

## 2026-12-21

### Negative letter-spacing destroys Arabic, and it is the first thing a designer reaches for

Six variants of the same line were rendered side by side. The correct one, one
with `letter-spacing: -0.02em`, one with `-0.04em`, one without `dir="rtl"`, one
with `line-height: 1.2`, one with a single-family font stack. Every broken one
still produced a frame. The negative spacing pulled the joins apart so the word
stopped reading as a word; without `dir` the question mark jumped to the wrong
end; at `line-height: 1.2` the marks of one line touched the next.

**Rule:** `letter-spacing` is `0` on Arabic, always. Gate: `negative-letter-spacing`.

### The first render overflowed the right edge

A title at 116px in a 1280 wide frame ran past the edge. Nothing warned. A
person looking at the frame saw it instantly. Measuring is the only way to catch
this before a human does.

**Rule:** every text box is measured against the safe box at three points inside
every beat. Gate: `safe-area/overflow`.

### The decorative quote mark was the second thing to overflow

A `”` set at 2x display size with `line-height: .9` overflowed its box, and the
gate fired on a node that carried no meaning. Two fixes, both kept: decoration
carries `aria-hidden="true"` and is skipped by the content check, and the mark
itself was resized and changed to `«`, which is what Arabic actually uses.

**Rule:** a check that fires on decoration teaches people to ignore the check.

### A horizontal slide crosses the safe edge mid-animation

List items entered from `x: 34`. The gate fired at the beat's 15% mark, when the
third item was still off to the side. The animation was not wrong, the axis was:
a horizontal entrance spends its first frames outside the box.

**Rule:** entrance animations move on y. Gate: `safe-area/overflow` catches the
rest.

### `document.fonts.check()` lies about subset fonts

`document.fonts.check('700 16px "Alexandria"')` returned false while the Arabic
text was rendering correctly. The default test string is Latin, and the Arabic
subset declares a `unicode-range` that excludes it. The check was measuring the
wrong thing.

**Rule:** inspect `FontFace.status` for the family instead of asking `check()`.
Gate: `font-loaded`.

### Gemini TTS arrives already clipped

Measured on all three voices across two batches of lines: every clip peaks at
exactly 0 dBFS, with flat factors from 2.9 to 14 depending on the line and the
voice. The 22 second frozen line scored 12.3 (Sadaltager), 10.2
(Zubenelgenubi) and 12.5 (Charon) on the leaderboard's own meter. The audio is limited, and partly clipped, before it
reaches us. A fixed -1 dB trim on the voice bus before the sidechain and the
normaliser stops those artefacts being baked into the mix. This is a property of
the service, not a taste call, so it is a constant in `src/audio/mix.mjs` rather
than a per-film setting.

### A free voice can be clean and still unusable

Microsoft's `ar-EG-SalmaNeural` produced 32.4 seconds for the frozen line,
101.9 wpm, 45 percent longer than Sadaltager, and fails the pace gate. Nothing
was wrong with the audio. The pace alone disqualifies it for video, which is why
`can_test` and `can_ship` are written down separately in the leaderboard.

### Pause density is invisible until it is measured

Charon and Sadaltager run the same 22 seconds on the frozen line, but Charon
takes 12 pauses to Sadaltager's 9, so it speaks at about 211 wpm between stops.
Two voices that look identical in duration cut very differently. This is why the
leaderboard measures before anyone listens.

### Music under voice needs a sidechain, not a dip

A static volume drop makes the music quiet everywhere, including the gaps where
it should breathe. A sidechain compressor keyed to the voice drops the bed only
while someone is speaking. `test/audio-ducking.mjs` measures the depth instead of
asserting it.

### A number on screen that the voice never says

The turn of the demo read `أول ٠٫٩ ثانية` while the spoken line said a different
figure. Both were rendered correctly. The numerals gate passed, because it checks
glyphs, not meaning: one number system, consistent digits, and the sentence still
contradicted itself in the same second.

**Rule:** every figure on screen must appear in the voice line. Numbers spelled as
words cannot be matched by a machine, so the beat declares the spoken form in
`spoken_digits` and the gate compares the two sets. Gates: `writing/number-mismatch`,
`writing/number-unspoken`.

### An em dash in the template is not a range

The attribution line under a quote carried a leading dash in the template, so a
caption that already ended a range rendered as a dash hanging off the left. The
dash belongs in the data, where the person writing the line can see it.

### Easing that finishes early looks like a frozen counter

A counter over a stretched beat used `outExpo`, which reaches 80% of its value in
the first fifth of the time and then crawls. It read as "stuck at ٣٠٠". Counting
with `outCubic` inside the first 2.2 seconds and holding on the real figure is
deliberate; crawling is not.

### A list of animation libraries is not a list of video tools

A list of fourteen "open-source animation projects for AI agents" arrived. Ten
were web animation libraries: they animate a page and produce no file. Two were
renderers (Remotion, Motion Canvas), one was a physics engine, one a 3D modeller.
The question that sorts them is not "can it animate" but "can it hand you a
finished MP4 without a human clicking through a GUI", and most of the list cannot.
Expect more of these lists; sort them by output, not by stars.

### A beat's length should be measured, not typed

A spoken beat's duration was a number in `script.json`. Every time the voice was
regenerated, that number was wrong, and the fix was: measure the clip, retype
every duration, render again. Motion Canvas solves this by making timing part of
the scene's control flow. We do not have control flow, so the clip is the
authority: `"dur": "auto"` measures the beat's own voice file and adds its tail.

### A gate that measured the wrong thing

The first frame-zero rule was the playbook's: top third against bottom third, and
the share of pixels off the modal colour. It passed our own empty frame 0. The
measurements were right and the conclusion was wrong: the background gradient put
48.5% of the frame off the modal value and 4 levels between the thirds, while
nothing was on screen. A rule about content was measuring the wallpaper.

**Fix:** render a ground frame with every scene element hidden, then count the
pixels frame 0 puts on top of it. Content is what the film added.

### The 3 second hold rule is true for footage and false for a text card

The flat 3s ceiling came from talking-head short-form. In the adhkar lane two
films hold a single card for 9 to 11 seconds at 585K and 1.66M views, one of them
nothing but حديث شريف on black. A genre-wide rule applied to the wrong genre is a
gate that blocks good work.

**Fix:** two limits by content type. A text card may hold as long as its own
sentence takes to read twice, capped at 6s; anything with a face, footage or a
screen recording still changes every 3s. Both halves measured the same way, and
the failure text says which half broke.

### A frontmatter colon that nobody parsed

`SKILL.md` shipped with a `description:` line containing a colon. It rendered
fine on GitHub and broke every YAML parser: `mapping values are not allowed here,
line 2, column 163`. Nothing in the build read the frontmatter, so nothing
failed. A skill whose header will not parse is a skill no agent can load.

**Rule:** every markdown frontmatter is parsed by a real parser in `npm test` and
in CI. `test/frontmatter.mjs`.

### The first half second is a gate now

A template that holds still when the film starts loses the viewer before the
first word. It is now checked on the template's own animation list: every beat
needs motion that begins inside its first 500ms. Gate: `motion/opening`.

### The subtitle arrives before the sentence

A subtitle appeared on the first frame of the beat while the voice was still on
its opening words. Nothing was broken; the caption was simply timed to the beat
instead of to the clip. With the convention that a spoken beat is its clip plus a
500ms tail, the clip midpoint is `(dur - 500) / 2`, and that is where a subtitle
belongs.

### A silent beat is the failure an agent never sees

A beat declared a spoken line, the clip was missing, and the render succeeded:
the film simply ended in silence. Nobody notices that in a log; every viewer
notices it in the first second.

**Rule:** a beat with a `say` line must have audio behind it. If the file is
missing and no TTS key is set, the build fails. Gate: `audio/missing-voice`.

### Deterministic seek beats a screen recorder

Playback and recording loses frames under load and never reproduces. Seeking a
paused timeline to an exact millisecond and screenshotting gives 438 frames of a
14.6 second film in about 40 seconds, identical on every run, and the audio can
be placed against the same clock.
