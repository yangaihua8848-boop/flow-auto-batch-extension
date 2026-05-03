const test = require('node:test');
const assert = require('node:assert/strict');
const {
  splitPromptLines,
  formatBatchId,
  sanitizePathSegment,
  buildDownloadPath
} = require('../src/shared');

test('splitPromptLines keeps one prompt per non-empty line', () => {
  assert.deepEqual(
    splitPromptLines('first prompt\nsecond prompt\n\n third prompt '),
    ['first prompt', 'second prompt', 'third prompt']
  );
});

test('sanitizePathSegment removes characters that cannot be used in download paths', () => {
  assert.equal(sanitizePathSegment('  my:batch/01?  '), 'my_batch_01_');
});

test('formatBatchId produces a stable folder name', () => {
  const stamp = formatBatchId(new Date('2026-05-03T09:15:27Z'));
  assert.equal(stamp, '2026-05-03_17-15-27');
});

test('buildDownloadPath nests files under the batch and prompt folders', () => {
  assert.equal(
    buildDownloadPath('2026-05-03_17-30-22', 1, 'image-1.png'),
    'Flow-Auto/2026-05-03_17-30-22/001/image-1.png'
  );
});
