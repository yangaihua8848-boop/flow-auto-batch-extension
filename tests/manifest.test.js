const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const manifest = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8')
);

test('manifest opens a stable Chrome side panel from the extension action', () => {
  assert.equal(manifest.side_panel.default_path, 'src/sidepanel.html');
  assert.ok(manifest.permissions.includes('sidePanel'));
  assert.ok(manifest.permissions.includes('debugger'));
  assert.equal(manifest.permissions.includes('clipboardWrite'), false);
  assert.equal(Object.hasOwn(manifest.action, 'default_popup'), false);
});
