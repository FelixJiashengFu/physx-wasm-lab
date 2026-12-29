import { scenes } from './i18n.js';
import { modes, profileFor } from './scales/profiles.js';

const clean = value => value.normalize('NFKC').toLowerCase().trim();
const index = Object.entries(scenes).map(([id, translations]) => {
  const mode = profileFor(id)?.mode ?? 'bench';
  const title = [id, ...translations.map(([name]) => name)].map(clean);
  const full = clean([id, ...translations.flat(), ...modes[mode].name].join(' '));
  return { id, mode, title, full };
});

// Search across both languages independently of the displayed locale.
// An exact experiment ID ranks ahead of matches in explanatory text.
export function sceneMatches(input, filter) {
  const query = clean(input);
  if (!query) return index.filter(row => !filter || row.mode === filter).map(row => row.id);
  const terms = query.split(/\s+/);
  const score = row => row.id === query ? 0 : row.title.includes(query) ? 1 :
    row.title.some(name => name.includes(query)) ? 2 : 3;
  return index.filter(row => terms.every(term => row.full.includes(term)))
    .sort((a, b) => score(a) - score(b)).map(row => row.id);
}
