# Two projects worth reading, and what we took from them

Reviewed 2026-12-22. Neither is a dependency. haraka's value is that it is
Arabic-correct and that its gates fail a build; wrapping someone else's renderer
would trade that away for a feature list.

## Remotion Skills (remotion-dev/skills)

The official agent skills for Remotion: 257 files, fourteen skills, a router
skill (`remotion-best-practices`) that loads a per-topic `REFERENCE.md` only when
the task needs it. Each technique folder carries its own assets and scripts
beside the instructions.

**What it does better than us**

- **Routing.** One small entry file dispatches to per-topic references. Our
  `SKILL.md` is a single document that an agent reads in full before it starts.
- **Colocation.** A technique's script, assets and reference live in one folder,
  so nothing has to be hunted for.
- **Link checking.** `scripts/validate-links.ts` walks every markdown link in the
  repo. Documentation rots silently without it.
- **Generated README.** The README is built from the skills tree, so the list of
  skills cannot disagree with the folder.
- **Per-agent manifests.** `agents/openai.yaml` beside each skill.

**What we do better**

- Their skills teach a renderer that assumes Latin text. Nothing in 257 files
  mentions Arabic shaping, bidi, presentation forms or numeral policy.
- Their checks are link and structure checks. Ours fail a build on a broken
  frame, a caption that contradicts its voice, or a master that clips.

**Adopted:** link checking (`test/links.mjs`). **Not adopted:** the router split,
because at six documents our `SKILL.md` is still one readable page, and a router
that dispatches to two files is worse than one file. Revisit at twenty.

## Motion Canvas (motion-canvas/motion-canvas)

TypeScript animation driven by generator functions: `yield` means "this frame is
ready", `yield*` delegates, and a scene's duration is whatever the generators took
rather than a number written at the top.

**What it does better than us**

- **Timing is control flow.** A scene's length is a consequence of what it does.
  In haraka a beat's length is a number in `script.json` that has to be re-typed
  every time the voice is regenerated.
- **Named time events.** `waitUntil('event')` pauses on a named anchor that a
  person drags into place in the editor, so audio sync is data rather than a
  hard-coded millisecond.
- **A live editor** with a real-time preview.

**What we do better**

- Deterministic rendering: every frame is a seek, so the output is identical on
  every run and the audio can be placed against the same clock. Their preview is
  real time.
- The gates, again, and the fact that a broken frame stops a build.

**Adopted:** `dur: "auto"` in the spec. A beat with `"dur": "auto"` takes its
length from its own voice clip plus `tail` (default 500ms), measured with ffprobe
at load. That removes the re-render loop that produced tonight's 29.1 second cut:
measure the clip, retype every duration, render again. **Not adopted:** the
generator model. Our renderer seeks a paused timeline; generators want to run.

## The list itself

Ten of the fourteen projects in the list that started this review are web
animation libraries (GSAP, Anime.js, Motion One, Lottie and friends). They animate
a page; they do not produce a video file, and none of them has an opinion about
whether the letters on screen are joined. A list of animation libraries is not a
list of video tools, and the difference is whether something in it can hand you a
finished MP4 without a human clicking through a GUI.
