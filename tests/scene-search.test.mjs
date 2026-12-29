import assert from 'node:assert/strict';
import test from 'node:test';
import { scenes } from '../src/i18n.js';
import { sceneMatches } from '../src/scene-search.js';

test('every experiment is searchable by ID or bilingual title, across scale filters', () => {
  for (const [id, names] of Object.entries(scenes)) {
    assert.equal(sceneMatches('  ' + id.toUpperCase() + '  ', 'micro')[0], id);
    for (const [title] of names) assert.equal(sceneMatches(title)[0], id);
  }
  assert.deepEqual(sceneMatches('ＭＡＳＳ  质荷比'), ['spectrometer']);
  assert.ok(sceneMatches('bridge').includes('suspension'));
  assert.equal(sceneMatches('bridge')[0], 'bridge');
  assert.equal(sceneMatches('  ').length, 36);
  assert.equal(sceneMatches('', 'celestial').length, 3);
  assert.deepEqual(sceneMatches('not-a-scene'), []);
});
