const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const sidepanelHtml = fs.readFileSync(path.join(__dirname, '..', 'src', 'sidepanel.html'), 'utf8');

test('side panel ships with settings and refresh controls in Chinese by default', () => {
  assert.ok(sidepanelHtml.includes('id="settingsButton"'));
  assert.ok(sidepanelHtml.includes('id="refreshButton"'));
  assert.ok(sidepanelHtml.includes('id="languageSelect"'));
  assert.ok(sidepanelHtml.includes('设置'));
  assert.ok(sidepanelHtml.includes('刷新'));
  assert.ok(sidepanelHtml.includes('中文'));
  assert.ok(sidepanelHtml.includes('English'));
});
