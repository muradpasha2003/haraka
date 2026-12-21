# Arabic on screen: the six ways it breaks

Each of these produced a finished-looking frame. None of them raised an error in
the renderer, the font, or the browser. The only instrument that catches them is
a check, so each one is a gate.

## 1. Letters stop joining

**Symptom:** the word reads as a row of isolated letters, `ب ي ت` instead of `بيت`.

**Cause:** the text was split into separate elements per character, or
`letter-spacing` was set to a negative value. The browser shapes each text run
on its own, and a letter in its own span is its own run. Negative spacing pulls
apart the joins that survived.

**Fix:** reveal by word, never by letter. `letter-spacing: 0`, and do not set the
property at all on Arabic.

**Gate:** `fragmentation`, `negative-letter-spacing`.

## 2. The line reads in the wrong direction

**Symptom:** a question mark at the left end, a sentence that starts in the middle,
a colon that attaches to the wrong clause.

**Cause:** no `dir="rtl"`, so the paragraph direction came from an ancestor or
from the first strong character in the string. Mixed content (Arabic plus a Latin
product name) flips the run order.

**Fix:** `dir="rtl"` on every Arabic text node, not only on `<html>`. Keep Latin
terms wrapped in their own element when a term must stay left-to-right.

**Gate:** `direction`.

## 3. Marks clip into the next line

**Symptom:** the dots of one line touch the letters of the line above; a hamza
looks cut.

**Cause:** `line-height` below about 1.5. Arabic stacks marks above and below the
baseline, and Latin-tuned line heights do not leave room.

**Fix:** `line-height: 1.5` minimum, 1.6 to 1.7 for display type.

**Gate:** `line-height`.

## 4. Digits and punctuation change typeface

**Symptom:** the numbers in a sentence look lighter or wider than the words
around them.

**Cause:** the stack names one family. When that family lacks a glyph, the browser
falls back per glyph, and the fallback is chosen for the character, not for the
line.

**Fix:** Arabic family first, an explicit Latin fallback second, in the same
`font-family` value. Load both, subset both, inline both.

**Gate:** `font-fallback`, `font-loaded`.

## 5. The text is shaped twice

**Symptom:** letters look like isolated forms placed next to each other, often
with visible gaps, and no amount of CSS fixes it.

**Cause:** the string already contains presentation forms (U+FB50 to U+FDFF and
U+FE70 to U+FEFF), usually pasted from a PDF or a legacy tool. The shaper treats
them as ordinary characters and shapes them again.

**Fix:** store logical Arabic (U+0600 to U+06FF). Convert at the edge, never
before the text reaches the page.

**Gate:** `presentation-forms`.

## 6. Two number systems in one film

**Symptom:** ٣٧٥ on one beat, 375 on the next, or both inside one line.

**Cause:** nobody declared a policy. Arabic-Indic digits come from the copy,
Latin digits come from a counter or a code path.

**Fix:** declare `numerals` in the spec once. Every number, including counters,
goes through `HK.num()`.

**Gate:** `numerals`, `numerals-mixed`.

---

## Two layout failures that are not about letters

**Text outside the safe area.** On 9:16 the platforms own the top 12% (status and
header) and the bottom 20% (caption, buttons, progress bar). A title at the top
edge is covered in the feed and looks fine in the file. Every text box is
measured against the safe box at three points inside each beat.

**Entrance animations crossing the edge.** A horizontal slide spends its first
frames outside the box, and that is exactly when a frame gets grabbed. Animate on
y.
