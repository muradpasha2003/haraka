/* Scene templates. Each returns { html, anim } where anim is a declarative list
   of tracks the in-page runtime seeks. No template may set letter-spacing, and
   every Arabic text node carries dir="rtl" so it is correct even inside an LTR
   ancestor. */
import { title } from './title.mjs';
import { list } from './list.mjs';
import { counter } from './counter.mjs';
import { quote } from './quote.mjs';

export const TEMPLATES = { title, list, counter, quote };
