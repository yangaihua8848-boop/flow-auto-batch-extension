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
2. Open the extension side panel.
3. Paste prompts or import a `.txt` file.
4. Keep one prompt per line.
5. Set the download folder, prompt interval, and generation wait timeout.
6. Click the start button.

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

- Chrome extensions can save into folders under the default Downloads directory by passing a relative filename to `chrome.downloads.download`.
- The extension uses Chrome debugger input events because Flow only accepts trusted, keyboard-like prompt input.
- The extension waits for Flow to stop showing generation progress before downloading images, then waits for Chrome to finish each download.
- Model, aspect ratio, and image count controls were removed from the extension UI. Set those manually in Flow if you need to change them.

## Test

```bash
npm test
```
