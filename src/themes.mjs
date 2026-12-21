/* Three palettes, not one. A skill that ships a single palette makes every film
   look like the same film. Values are hex; contrast is checked by the gate. */
export const THEMES = {
  midnight: {
    bg: '#0B1020', fg: '#F2F5FF', muted: '#8C97B8',
    accent: '#FFB020', accent2: '#4C6FFF', card: '#151D38'
  },
  paper: {
    bg: '#F6F1E7', fg: '#17140F', muted: '#6B6255',
    accent: '#C2410C', accent2: '#1F6F5C', card: '#FFFDF8'
  },
  signal: {
    bg: '#08090A', fg: '#F5F7F4', muted: '#7C857F',
    accent: '#39FF88', accent2: '#00C2FF', card: '#121417'
  }
};

/* Sizes and their safe areas.
   The safe area is not symmetric: on 9:16 the platforms own the top (status and
   header) and the bottom (caption, buttons, progress), so a title that sits at
   y=0 or a CTA at the very bottom is covered in the feed even though it looks
   fine in the render. Numbers are fractions of width/height. */
export const SIZES = {
  '1080x1920': { w: 1080, h: 1920, ratio: '9:16', safe: { top: 0.12, bottom: 0.20, left: 0.07, right: 0.07 } },
  '1080x1080': { w: 1080, h: 1080, ratio: '1:1', safe: { top: 0.08, bottom: 0.10, left: 0.07, right: 0.07 } },
  '1920x1080': { w: 1920, h: 1080, ratio: '16:9', safe: { top: 0.08, bottom: 0.08, left: 0.06, right: 0.06 } }
};
