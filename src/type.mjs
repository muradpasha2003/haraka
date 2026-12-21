/* Type scale in px, authored per size so a 1080-wide frame and a 1920-wide frame
   read at the same apparent weight. Every Arabic block sets a line-height of at
   least 1.5: Arabic stacks marks above and below the baseline, and 1.2 clips the
   diacritics of one line into the next. */
export function scale(sizeKey) {
  const wide = sizeKey === '1920x1080';
  return wide
    ? { display: 132, title: 92, body: 54, small: 34, badge: 44, gap: 40 }
    : { display: 116, title: 78, body: 46, small: 30, badge: 38, gap: 34 };
}
