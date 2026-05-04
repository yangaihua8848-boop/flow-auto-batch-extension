# Flow Auto Batch Extension

## 中文简介

Flow Auto Batch Extension 是一个用于 Google Flow 的 Chrome 浏览器插件。它可以把多条提示词按行批量输入到 Flow，等待每次生成真正完成后，再自动下载本次生成出的图片，并按批次和提示词序号整理到下载文件夹中。

它的核心目标是解决 Flow 手动批量出图时的重复操作问题：不用一条一条复制提示词、等待生成、手动保存图片。插件会使用接近真实键盘输入的方式填写提示词，避免 Flow 只显示文字但没有真正识别输入的问题；同时会等待生成状态结束、图片加载完成、Chrome 下载完成后，再继续下一条任务，尽量减少漏图、坏图和提前下载半成品的情况。

## English Description

Flow Auto Batch Extension is a Chrome extension for running prompt batches in Google Flow and saving the generated images into organized folders under Chrome's default Downloads directory.

Core features:

- Batch prompt input: paste multiple prompts or import a `.txt` file, with one prompt per line.
- Google Flow automation: automatically fills the Flow prompt box, submits each prompt, and moves through the list one by one.
- Trusted keyboard-like input: uses Chrome debugger input events so Flow treats the prompt as real user input instead of only visually inserted text.
- Reliable generation waiting: waits for Flow's visible generation/progress state to finish before collecting images.
- Complete image collection: tracks newly appeared media, waits for the image list to become stable, and avoids limiting downloads to a stale expected count.
- Loaded-image guard: only treats an image as downloadable after the browser reports that the image has finished loading.
- Safer downloads: waits for Chrome to confirm every download is complete before continuing, and retries interrupted downloads.
- Organized output folders: saves files by batch timestamp and prompt index, making it easier to match each image with the prompt that produced it.
- Simplified UI: removes unused model, aspect ratio, and image count controls from the extension panel; those settings can be selected manually in Flow.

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
