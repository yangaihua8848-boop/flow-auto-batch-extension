# Flow Auto Batch Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a Chrome extension that reads prompts from pasted text or TXT files, sends them one by one into Google Flow, and saves generated images into `Downloads/Flow-Auto/<batch>/<prompt>/...`.

**Architecture:** Start with pure helper functions and tests, then wire the popup, background downloader, and content automation around those helpers. Keep browser-facing code small and use shared utilities for all path and prompt handling.

**Tech Stack:** Manifest V3 Chrome extension, vanilla JS, `node:test`.

---

### Task 1: Shared helper module and tests

**Files:**
- Create: `src/shared.js`
- Create: `tests/shared.test.js`
- Create: `package.json`

- [ ] **Step 1: Write the failing test**

```js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/shared.test.js`
Expected: FAIL because `../src/shared` does not exist yet.

- [ ] **Step 3: Write minimal implementation**

```js
function splitPromptLines(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

module.exports = {
  splitPromptLines
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/shared.test.js`
Expected: PASS for the prompt split test.

- [ ] **Step 5: Commit**

```bash
git add src/shared.js tests/shared.test.js package.json
git commit -m "feat: add shared helpers"
```

### Task 2: Popup UI

**Files:**
- Create: `src/popup.html`
- Create: `src/popup.css`
- Create: `src/popup.js`

- [ ] **Step 1: Write the failing test**

Use the shared helper tests as the safety net for path and prompt handling before wiring UI events.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/shared.test.js`
Expected: PASS after helpers are in place.

- [ ] **Step 3: Write minimal implementation**

Create a popup with a multiline text area, TXT upload button, model selector, aspect ratio selector, image count selector, and a start button that sends the batch settings to the active tab.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/shared.test.js`
Expected: still PASS.

- [ ] **Step 5: Commit**

```bash
git add src/popup.html src/popup.css src/popup.js
git commit -m "feat: add popup ui"
```

### Task 3: Background downloads

**Files:**
- Create: `src/background.js`

- [ ] **Step 1: Write the failing test**

Add a helper assertion in `tests/shared.test.js` for `buildDownloadPath('2026-05-03_17-30-22', 1, 'image-1.png')`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/shared.test.js`
Expected: FAIL until the path helper is extended.

- [ ] **Step 3: Write minimal implementation**

Implement a message handler that downloads image URLs to paths shaped like `Flow-Auto/<batch>/<prompt>/<file>`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/shared.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/background.js src/shared.js tests/shared.test.js
git commit -m "feat: add download routing"
```

### Task 4: Flow page automation

**Files:**
- Create: `src/content.js`

- [ ] **Step 1: Write the failing test**

The shared helper test suite stays green while the content script is added.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/shared.test.js`
Expected: PASS.

- [ ] **Step 3: Write minimal implementation**

Implement visible element detection, prompt box filling, send button clicking, and a poller for new generated images.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/shared.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/content.js
git commit -m "feat: add flow automation"
```

### Task 5: Manifest and load path

**Files:**
- Create: `manifest.json`
- Create: `README.md`

- [ ] **Step 1: Write the failing test**

No additional unit test is needed; verify the extension folder loads in Chrome after the files exist.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/shared.test.js`
Expected: PASS.

- [ ] **Step 3: Write minimal implementation**

Wire the background worker, popup, and content script together under Manifest V3.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/shared.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add manifest.json README.md
git commit -m "feat: wire extension manifest"
```
