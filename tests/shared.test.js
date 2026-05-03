const test = require('node:test');
const assert = require('node:assert/strict');
const {
  splitPromptLines,
  formatBatchId,
  sanitizePathSegment,
  buildDownloadPath,
  buildFlowSelectionPlan,
  normalizeBatchConfig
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

test('normalizeBatchConfig keeps image settings and drops quality', () => {
  const config = normalizeBatchConfig({
    promptsText: 'one\n\ntwo',
    model: 'Nano Banana 2',
    aspectRatio: '16:9',
    imageCount: '4',
    quality: 'High'
  }, new Date('2026-05-03T09:15:27Z'));

  assert.deepEqual(config.prompts, ['one', 'two']);
  assert.equal(config.model, 'Nano Banana 2');
  assert.equal(config.aspectRatio, '16:9');
  assert.equal(config.imageCount, 4);
  assert.equal(Object.hasOwn(config, 'quality'), false);
});

test('buildFlowSelectionPlan clicks image mode, aspect ratio, count, and model', () => {
  assert.deepEqual(
    buildFlowSelectionPlan({
      model: 'Nano Banana Pro',
      aspectRatio: '9:16',
      imageCount: 4
    }),
    [
      { type: 'mode', label: '图片' },
      { type: 'aspectRatio', label: '9:16' },
      { type: 'imageCount', label: 'x4' },
      { type: 'model', label: 'Nano Banana Pro' }
    ]
  );
});

test('buildFlowSelectionPlan uses the Flow label for one image', () => {
  assert.deepEqual(
    buildFlowSelectionPlan({
      model: 'Nano Banana 2',
      aspectRatio: '1:1',
      imageCount: 1
    }),
    [
      { type: 'mode', label: '图片' },
      { type: 'aspectRatio', label: '1:1' },
      { type: 'imageCount', label: '1x' },
      { type: 'model', label: 'Nano Banana 2' }
    ]
  );
});
