# The writing layer

A correct render of a film nobody watches is still a failure. This is what the
four beats do and why they are enforced instead of suggested.

The evidence behind them is one real video we tore down: 375 views, an average
watch time of 4 seconds out of 36, and 3.4% of viewers reaching 20 seconds. Most
people left inside the first five seconds, which means the film lost them before
it had said anything. The shape below is built to survive that window.

## 1. Hook, inside 0.9 seconds

The first beat has to be readable before the platform's own chrome has finished
settling. That rules out an intro, a logo, a "في الفيديو ده هنتكلم عن", and any
sentence that starts with context.

What works: a number, a contradiction, a claim someone would argue with.

- `الفيديو بتاعك بيتشاف ٤ ثواني` (a number)
- `الناس مش بتكمل الفيديو، هي بتقرر في أول ثانية`
- `٩٠٪ من الشغل في الفيديو بيضيع في أول ٩٠٠ مللي`

The gate checks that the first beat is the hook, that it starts at 0, and that it
lasts at least 900ms so its own entrance finishes inside the window.

## 2. Question

The viewer is already asking something. Say it before they scroll.

- `طب ليه الناس بتمشي قبل ما تفهم حاجة؟`
- `ليه الفيديو اللي تعبنا فيه مش بيتشاف؟`

The gate requires at least one beat with `role: "question"`.

## 3. Example

One concrete thing. A real number, a real list, a real screenshot described in
words. Not "الجودة مهمة", but "٣٧٥ مشاهدة، و٣٫٤٪ بس وصلوا ٢٠ ثانية".

Lists work when they are three items and each item is under 52 characters. Longer
and the viewer reads the first line and leaves.

The gate requires at least one `example` beat and enforces the item length.

## 4. Turn

The last beat reframes what came before. It is the sentence someone repeats.

- `المشكلة مش في الفيديو، في أول ٠٫٩ ثانية`
- `مش محتاج كاميرا، محتاج سطر أول`

The gate requires the last beat to be the turn.

## Pacing

- 6 to 60 seconds total.
- No beat holds longer than 6 seconds.
- A title line over 64 characters is rejected: at this type size it wraps into
  something nobody reads.

## Timing convention

A spoken beat lasts its clip plus a 500ms tail. Set `dur` from the measured clip
(`ffprobe -show_entries format=duration`), never from a guess: the film follows
the voice, not the other way round. Subtitle entrances are placed at the clip
midpoint, `(dur - 500) / 2`, so the caption lands with the sentence.

## Screen text and spoken text are different objects

Every beat has `text` (what is on screen) and `say` (what the voice says). Keep
them different. The screen gets the shortest version that still means something;
the voice gets the natural sentence with its connectors. A voice reading the
on-screen line sounds like a machine reading a slide.
