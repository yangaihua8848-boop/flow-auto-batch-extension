# Flow Auto Batch Extension

Chrome extension for batching prompts into Google Flow and saving generated images into nested folders under the default Downloads directory.

## Load In Chrome

1. Open `chrome://extensions/`.
2. Enable `Developer mode`.
3. Click `Load unpacked`.
4. Select this folder:

```text
C:\Users\Spike\3D Objects\flow-auto-batch-extension
```

## Use

1. Open your Flow project page on `https://labs.google/.../flow/...`.
2. Open the extension popup.
3. Paste prompts or import a `.txt` file.
4. Keep one prompt per line.
5. Set model text, image count, quality, delay, and timeout.
6. Click `开始`.

Downloads are saved like this:

```text
Downloads/
  Flow-Auto/
    2026-05-03_17-30-22/
      001/
        prompt.txt
        image-1.png
      002/
        prompt.txt
        image-1.png
```

## Notes

- Chrome extensions can save into folders under the default Downloads directory by passing a relative filename to `chrome.downloads.download`.
- The first version uses visible text and element-position heuristics because Flow's page markup may change.
- If the extension cannot find model, quality, or count controls, leave those settings selected manually on the Flow page before starting the batch.

## Test

```bash
npm test
```
