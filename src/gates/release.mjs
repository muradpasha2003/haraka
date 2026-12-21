/* The three checks that are not render gates, because they are about a film's
   life rather than its frames: was it heard on a phone, does it have variants,
   and were its numbers recorded. They run in `haraka release-check`. */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';

const strip = (spec) => ({ ...spec, beats: spec.beats.slice(1) });

/* 17. audio/phone-test — not automatable. A person plays the mix on a phone
   speaker in a room with noise, without looking at the screen, and records it. */
export function checkPhoneTest(spec) {
  const t = spec.phone_test;
  if (t && t.date && t.by && t.result) return [];
  return [{ rule: 'audio/phone-test',
    detail: 'no phone test recorded; play the mix on a phone speaker in a noisy room and store {date, by, result} as phone_test' }];
}

/* 18. data/variant-set — three hooks over one body, one family id, only beat 1
   differs. A film is not done until the hook can be compared. */
export function checkVariantSet(specPath, spec) {
  const dir = dirname(specPath);
  const family = spec.family;
  if (!family) {
    return [{ rule: 'data/variant-set', detail: 'no family id; three hook variants of one body are required before a film is done' }];
  }
  const files = readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'metrics.json');
  const siblings = [];
  for (const f of files) {
    try {
      const s = JSON.parse(readFileSync(join(dir, f), 'utf8'));
      if (s.family === family) siblings.push({ file: f, spec: s });
    } catch {}
  }
  const v = [];
  if (siblings.length < 3) {
    v.push({ rule: 'data/variant-set', detail: `family ${family} has ${siblings.length} variant(s); three are required` });
  }
  const body = JSON.stringify(strip(spec));
  const differing = siblings.filter((s) => JSON.stringify(strip(s.spec)) !== body);
  if (differing.length) {
    v.push({ rule: 'data/variant-set', detail: `variants differ outside beat 1: ${differing.map((d) => d.file).join(', ')}` });
  }
  return v;
}

/* 19. data/four-metrics — no film is analysed without all four. */
export function checkMetrics(specPath) {
  const file = join(dirname(specPath), 'metrics.json');
  if (!existsSync(file)) {
    return [{ rule: 'data/four-metrics',
      detail: 'no metrics.json beside the script; record three_second_hold, average_percentage_viewed, reach_20s, shares_saves' }];
  }
  const m = JSON.parse(readFileSync(file, 'utf8'));
  const need = ['three_second_hold', 'average_percentage_viewed', 'reach_20s', 'shares_saves'];
  const missing = need.filter((k) => m[k] === undefined || m[k] === null);
  if (missing.length) return [{ rule: 'data/four-metrics', detail: `metrics.json is missing ${missing.join(', ')}` }];
  return [];
}
