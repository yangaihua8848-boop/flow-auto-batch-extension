const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const backgroundSource = fs.readFileSync(
  path.join(__dirname, '..', 'src', 'background.js'),
  'utf8'
);
const contentSource = fs.readFileSync(
  path.join(__dirname, '..', 'src', 'content.js'),
  'utf8'
);

test('prompt fill uses debugger insertText before typed key fallback', () => {
  assert.match(contentSource, /FLOW_AUTO_TRUSTED_INSERT_TEXT/);
  assert.match(contentSource, /FLOW_AUTO_TRUSTED_TYPE_TEXT/);
  assert.match(backgroundSource, /type:\s*'keyDown'/);
});

test('batch runner treats zero generated images as an error unless Flow failed the prompt', () => {
  assert.match(contentSource, /if \(!imageUrls\.length\)/);
  assert.match(contentSource, /findGenerationFailure\(\)/);
  assert.match(contentSource, /skipped/);
  assert.match(contentSource, /continue;/);
  assert.match(contentSource, /no images appeared before timeout/);
});

test('image collector waits for a quiet period and returns every new image', () => {
  assert.match(contentSource, /quietMs/);
  assert.match(contentSource, /lastFoundAt/);
  assert.match(contentSource, /isGenerationInProgress\(\)/);
  assert.doesNotMatch(contentSource, /slice\(0,\s*expectedCount\)/);
});

test('image collector does not download partial results when Flow is still generating at timeout', () => {
  assert.match(contentSource, /generationDeadline/);
  assert.match(contentSource, /still generating/);
});

test('background waits for Chrome downloads to finish before reporting success', () => {
  assert.match(backgroundSource, /chrome\.downloads\.onChanged\.addListener/);
  assert.match(backgroundSource, /delta\.state\.current === 'complete'/);
  assert.match(backgroundSource, /delta\.error/);
});

test('background retries interrupted downloads before giving up', () => {
  assert.match(backgroundSource, /DOWNLOAD_RETRY_COUNT/);
  assert.match(backgroundSource, /downloadUrlWithRetries/);
  assert.match(backgroundSource, /attempt <= DOWNLOAD_RETRY_COUNT/);
});

test('batch runner stops when Flow reports a missing prompt', () => {
  assert.match(contentSource, /findPromptRequiredError\(\)/);
  assert.match(contentSource, /Flow rejected the prompt input/);
  assert.match(contentSource, /必须提供提示/);
  assert.match(contentSource, /text\.length <= 80/);
});

test('prompt fill verifies Flow accepted the input before submitting', () => {
  assert.match(contentSource, /readEditableText\(target\)/);
  assert.match(contentSource, /Flow prompt input did not accept the prompt text/);
});
