# Flow Auto Batch Extension Design

**Goal:** Build a Chrome extension that batches prompts into Google Flow, submits them one by one, and auto-downloads the generated images into a nested folder structure under the default Downloads directory.

**Architecture:** The extension is split into a Chrome side panel UI, a content script, a background service worker, and a small shared helper module. The side panel collects prompts, TXT uploads, and generation settings. The content script drives the Flow page DOM. The background worker owns downloads so files can be saved into `Downloads/Flow-Auto/<batch>/<prompt>/...`.

**Tech Stack:** Chrome Extension Manifest V3, vanilla HTML/CSS/JS, `chrome.storage`, `chrome.runtime`, `chrome.downloads`, `node:test` for helper tests.

---

## Requirements

- Each non-empty line in the input TXT becomes one prompt.
- The side panel can also accept pasted prompt text.
- The side panel offers model, aspect ratio, image count, delay, and timeout settings.
- The extension must create one new batch folder for each run.
- Each prompt must get its own subfolder inside the batch folder.
- Prompt TXT files are input only and are not downloaded.
- Generated images must be saved under the default Downloads directory, not a custom filesystem path.
- The folder layout must be deterministic and readable.
- The automation must be user-triggered from the side panel.

## Folder Layout

Example:

```text
Downloads/
  Flow-Auto/
    2026-05-03_17-30-22/
      001/
        image-1.png
        image-2.png
      002/
        image-1.png
```

## Components

### `src/shared.js`

Pure helpers shared by the side panel, content script, and background worker.

Responsibilities:

- split TXT content into prompt lines
- format batch ids
- sanitize folder/file path segments
- build download paths

### `src/sidepanel.html`, `src/popup.css`, `src/sidepanel.js`

User entry point for prompt input and settings.

Responsibilities:

- text area for pasted prompts
- TXT file upload
- controls for model, aspect ratio, image count, delay, and timeout
- start/pause/stop buttons
- send the full batch configuration to the content script

### `src/content.js`

Automation runner inside the Flow page.

Responsibilities:

- locate the prompt box and send button
- fill one prompt at a time
- try to select image mode, aspect ratio, image count, and model controls by label
- wait for generated images to appear
- forward newly generated image URLs to the background worker for download

### `src/background.js`

Download coordinator.

Responsibilities:

- assign the batch folder path
- download generated images into nested folders
- keep downloads grouped by batch and prompt index

## Testing Strategy

- Add unit tests for prompt parsing and download path generation.
- Keep the DOM automation lightly coupled so it can be tested manually against the live Flow page.
- Verify the extension in Chrome by loading the unpacked folder and running a small batch.

## Risks

- Flow's DOM may change, so the content script should use label-based and visibility-based heuristics rather than brittle selectors.
- Generated images may be served as blob URLs or dynamically inserted elements, so the image detector should watch for new visible image nodes and fall back to download buttons when present.
- Chrome download behavior depends on browser policy, so the extension should keep all downloads user-initiated through the side-panel-triggered run.
