# Fonts

Alexandria, by Mohamed Gaber and contributors, SIL Open Font License 1.1.
Downloaded as separate Arabic and Latin subsets and committed here so a render
never depends on the network.

Four files: Arabic 400/700 and Latin 400/700, `woff2`. `src/scene.mjs` inlines
them as data URIs and declares each with its own `unicode-range`, which is what
keeps digits and punctuation on the Latin subset and letters on the Arabic one.

Do not add a font without checking that it has real Arabic presentation forms and
that its `line-height` needs are met at 1.5.
