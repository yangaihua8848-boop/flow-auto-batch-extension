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
2. Click the Flow Auto Batch extension icon to open the Chrome side panel.
3. Paste prompts or import a `.txt` file.
4. Keep one prompt per line.
5. Set model, aspect ratio, image count, delay, and timeout.
6. Use `设置` to switch languages or `刷新` to reload the current Flow tab.
7. Click `开始`.

Downloads are saved like this:

```text
Downloads/
  Flow-Auto/
    2026-05-03_17-30-22/
      001/
        image-1.png
      002/
        image-1.png
```

## Notes

- The control UI runs in Chrome's native side panel, so clicking the Flow page does not close it.
- The automation uses browser-level input events through the Chrome debugger API because Flow ignores ordinary synthetic DOM typing.
- Chrome extensions can save into folders under the default Downloads directory by passing a relative filename to `chrome.downloads.download`.
- If the extension cannot find a model, aspect ratio, or count control, leave that setting selected manually on the Flow page before starting the batch.

## Test

```bash
npm test
```
