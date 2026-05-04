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

## 下载和安装 / Download and Install

普通用户不需要安装开发工具，只需要从 GitHub Release 下载压缩包，然后在 Chrome 里加载未打包扩展。

Users do not need developer tooling. Download the release zip from GitHub, extract it, and load it as an unpacked Chrome extension.

### 给普通用户的安装步骤

1. 打开项目的 Releases 页面：
   `https://github.com/yangaihua8848-boop/flow-auto-batch-extension/releases`
2. 下载最新版本里的 `flow-auto-batch-extension-v0.3.0.zip`。
3. 解压这个 zip 文件，得到插件文件夹。
4. 打开 Chrome，进入 `chrome://extensions/`。
5. 打开右上角的 `Developer mode` / `开发者模式`。
6. 点击 `Load unpacked` / `加载已解压的扩展程序`。
7. 选择刚才解压出来的插件文件夹。
8. 打开 Google Flow 页面，然后点击浏览器扩展图标或侧边栏开始使用。

### Installation Steps For Users

1. Open the Releases page:
   `https://github.com/yangaihua8848-boop/flow-auto-batch-extension/releases`
2. Download `flow-auto-batch-extension-v0.3.0.zip` from the latest release.
3. Extract the zip file.
4. Open Chrome and go to `chrome://extensions/`.
5. Enable `Developer mode`.
6. Click `Load unpacked`.
7. Select the extracted extension folder.
8. Open Google Flow, then use the extension from Chrome's extension UI or side panel.

## 使用方法 / Use

1. 打开你的 Google Flow 项目页面，地址通常是 `https://labs.google/.../flow/...`。
2. 打开插件侧边栏。
3. 粘贴多条提示词，或者导入 `.txt` 文件。
4. 每一行放一条提示词。
5. 设置下载文件夹、每条提示词之间的间隔、等待生成的超时时间。
6. 点击开始按钮。
7. 插件会逐条输入提示词、等待 Flow 生成完成、自动下载图片。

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

## 发布新版本 / Create A New Release

维护者发布新版时，可以按这个流程：

1. 确认代码已经提交并推送。
2. 创建并推送版本标签，例如：

```bash
git tag v0.3.0
git push origin v0.3.0
```

3. 打包插件 zip，例如：

```bash
git archive --format=zip --output flow-auto-batch-extension-v0.3.0.zip v0.3.0
```

4. 打开 GitHub Releases 页面：
   `https://github.com/yangaihua8848-boop/flow-auto-batch-extension/releases`
5. 点击 `Draft a new release`。
6. 选择刚推送的 tag，比如 `v0.3.0`。
7. Release title 填 `v0.3.0`。
8. 上传 `flow-auto-batch-extension-v0.3.0.zip` 到 release assets。
9. 点击 `Publish release`。

## Notes

- Chrome extensions can save into folders under the default Downloads directory by passing a relative filename to `chrome.downloads.download`.
- The extension uses Chrome debugger input events because Flow only accepts trusted, keyboard-like prompt input.
- The extension waits for Flow to stop showing generation progress before downloading images, then waits for Chrome to finish each download.
- Model, aspect ratio, and image count controls were removed from the extension UI. Set those manually in Flow if you need to change them.

## Test

```bash
npm test
```
