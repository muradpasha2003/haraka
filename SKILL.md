---
name: haraka
description: >-
  Produce an Arabic-first motion-graphics MP4 from a topic. Use for any vertical
  video, promo, explainer or announcement that must look right in Arabic: joined
  letters, right-to-left layout, timed animation and a synced Egyptian Arabic
  voiceover. The gates fail the build on broken Arabic, so the output is correct
  or it does not render.
---

# haraka

You are about to make a video in Arabic. Read this whole file before the first
command. The rules here are not style advice, they are the difference between a
film that reads and a film that looks like a machine wrote it.

## The flow

1. **Take the topic as one line.** Do not expand it into a treatment. One line
   is the whole brief.

2. **Write five beats, in this order** (full rubric in `docs/writing-layer.md`):

   - `hook` first, readable inside 0.9 seconds. A fact, a number, a contradiction.
   - `question` next: the question the viewer is already asking.
   - `example` (one or two beats): something concrete. A real number, a real list.
   - `turn` last: one sentence that reframes what came before.

   Write in Egyptian Arabic, spoken register, the way the person talks. No فصحى,
   no marketing voice, no "في عالم اليوم".

3. **Scaffold:** `node bin/haraka.mjs new <slug> --topic "<the line>"`

4. **Fill `script.json`.** Timings are milliseconds. Sizes are `1080x1920`,
   `1080x1080` or `1920x1080`. Themes are `midnight`, `paper`, `signal`. Declare
   `numerals` once: `arabic-indic` or `latin`, never both.

   Every beat that is spoken gets a `say` line. The spoken line and the on-screen
   line are different objects: the screen gets short, the voice gets natural.

5. **Run the gates before anything else:** `node bin/haraka.mjs build <spec>`

   Read the violations. They name the rule, the element and the text. Fix the
   cause, never the check. If a rule blocks you and you believe the rule is wrong,
   stop and say so; do not edit `src/gates`.

6. **Render:** `node bin/haraka.mjs render <spec>`

7. **Look at the output.** Extract frames at each beat and actually look:
   `ffmpeg -ss 1.2 -i out/<slug>.mp4 -frames:v 1 /tmp/f.png`. A gate checks
   layout, not taste. Check that the line breaks fall where a person would break
   them, that nothing collides, and that the first frame is not empty.

8. **Audio, if the film is voiced:** `node bin/haraka.mjs audio <spec>`, then
   render again. Needs `GEMINI_API_KEY`.

9. **Deliver** the MP4, and one frame per beat so a person can check without
   playing the file.

## Hard rules

- Never split Arabic per character. Reveal by word (`HK.splitWords`). Letters
  inside one text run are the only thing the shaper joins.
- Never set negative `letter-spacing`, and never set `letter-spacing` on Arabic
  at all.
- Every Arabic text node carries `dir="rtl"`, even inside an RTL page, because
  components get reused in other contexts.
- `line-height` of at least 1.5 on Arabic blocks.
- Font stack: Arabic family first, Latin fallback second, always both.
- Keep text inside the safe area. On 9:16 the top 12% and bottom 20% belong to
  the platform, not to you.
- Numbers: one policy per film. Counters run through `HK.num`, never raw digits.
- Entrance animations move on the y axis. A horizontal slide can cross the safe
  edge mid-animation, which is exactly when a screenshot gets taken.

## Extending it

Every time something breaks, add one dated entry to `LEARNINGS.md`: what broke,
what you saw, what fixed it. If the fix is a rule that can be checked, add the
check to `src/gates/` and a case to `test/prove-gates.mjs`, so the same mistake
cannot reach a render again.

A rule that only exists in prose gets skipped. A rule that fails the build does
not.
