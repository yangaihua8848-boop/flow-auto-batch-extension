(function initContentScript() {
  const state = {
    running: false,
    paused: false,
    stopRequested: false,
    currentBatch: null
  };

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || typeof message !== 'object') {
      return false;
    }

    if (message.type === 'FLOW_AUTO_START') {
      if (state.running) {
        sendResponse({ ok: false, error: 'A batch is already running.' });
        return true;
      }

      startBatch(message.payload)
        .catch((error) => publishStatus('error', error.message));
      sendResponse({ ok: true });
      return true;
    }

    if (message.type === 'FLOW_AUTO_PAUSE') {
      state.paused = true;
      publishStatus('paused', 'Paused after the current page action.');
      sendResponse({ ok: true });
      return true;
    }

    if (message.type === 'FLOW_AUTO_RESUME') {
      state.paused = false;
      publishStatus('running', 'Resumed.');
      sendResponse({ ok: true });
      return true;
    }

    if (message.type === 'FLOW_AUTO_STOP') {
      state.stopRequested = true;
      state.paused = false;
      publishStatus('stopping', 'Stopping after the current page action.');
      sendResponse({ ok: true });
      return true;
    }

    return false;
  });

  async function startBatch(config) {
    const prompts = Array.isArray(config.prompts) ? config.prompts : [];
    if (!prompts.length) {
      throw new Error('No prompts were provided.');
    }

    state.running = true;
    state.paused = false;
    state.stopRequested = false;
    state.currentBatch = config.batchId;

    await publishStatus('running', `Started ${prompts.length} prompts.`);

    try {
      for (let index = 0; index < prompts.length; index += 1) {
        if (state.stopRequested) {
          break;
        }

        await waitIfPaused();

        const promptIndex = index + 1;
        const prompt = prompts[index];
        await publishStatus('running', `Prompt ${promptIndex}/${prompts.length}: preparing.`);

        const beforeImages = collectMediaSnapshot();
        const input = findPromptInput();
        if (!input) {
          throw new Error('Could not find the Flow prompt input box.');
        }

        await fillPromptInput(input, prompt);
        await sleep(350);

        await submitPrompt(input);
        await sleep(600);
        const promptError = findPromptRequiredError();
        if (promptError) {
          throw new Error(`Flow rejected the prompt input: ${promptError}`);
        }

        await publishStatus('running', `Prompt ${promptIndex}/${prompts.length}: waiting for images.`);

        const imageUrls = await waitForNewImages({
          beforeImages,
          expectedCount: Number(config.imageCount) || 1,
          timeoutMs: Number(config.timeoutMs) || 180000
        });
        if (!imageUrls.length) {
          const generationFailure = findGenerationFailure();
          if (generationFailure) {
            await publishStatus(
              'running',
              `Prompt ${promptIndex}/${prompts.length}: skipped (${generationFailure}).`
            );
            continue;
          }

          throw new Error(`Prompt ${promptIndex}/${prompts.length}: no images appeared before timeout.`);
        }

        for (let imageIndex = 0; imageIndex < imageUrls.length; imageIndex += 1) {
          await sendRuntimeMessage('FLOW_AUTO_DOWNLOAD_IMAGE', {
            batchId: config.batchId,
            rootFolder: config.rootFolder,
            promptIndex,
            imageIndex: imageIndex + 1,
            filename: `image-${imageIndex + 1}.${inferImageExtension(imageUrls[imageIndex])}`,
            url: imageUrls[imageIndex]
          });
        }

        await publishStatus(
          'running',
          `Prompt ${promptIndex}/${prompts.length}: downloaded ${imageUrls.length} image(s).`
        );

        if (index < prompts.length - 1) {
          await waitWithPause(Number(config.delayMs) || 30000);
        }
      }

      await publishStatus(
        state.stopRequested ? 'stopped' : 'complete',
        state.stopRequested ? 'Batch stopped.' : 'Batch complete.'
      );
    } finally {
      state.running = false;
      state.paused = false;
      state.stopRequested = false;
    }
  }

  function findPromptInput() {
    const selectors = [
      'textarea',
      'input[type="text"]',
      '[contenteditable="true"]',
      '[role="textbox"]'
    ];
    const candidates = selectors
      .flatMap((selector) => queryAllDeep(selector))
      .filter(isVisible)
      .map((element) => ({
        element,
        score: scorePromptInput(element)
      }))
      .sort((a, b) => b.score - a.score);

    return candidates.length ? candidates[0].element : null;
  }

  function scorePromptInput(element) {
    const rect = element.getBoundingClientRect();
    const text = [
      element.getAttribute('placeholder'),
      element.getAttribute('aria-label')
    ].filter(Boolean).join(' ').toLowerCase();

    let score = 0;
    const tag = element.tagName.toLowerCase();
    if (tag === 'textarea' || tag === 'input') {
      score += 5000;
    }
    if (element.isContentEditable) {
      score += 4000;
    }
    if (element.getAttribute('role') === 'textbox') {
      score += 2500;
    }
    if (element.children.length === 0) {
      score += 700;
    } else {
      score -= element.children.length * 200;
    }
    if (/prompt|create|生成|创作|希望/.test(text)) {
      score += 700;
    }
    if (rect.top > window.innerHeight * 0.45) {
      score += 300;
    }
    if (rect.width > 300) {
      score += 150;
    }
    if (/banana|nano|x[1-4]|1x|16:9|4:3|1:1|3:4|9:16/.test(normalizeChoiceText(element.textContent))) {
      score -= 1000;
    }
    return score;
  }

  async function fillPromptInput(element, value) {
    const target = resolvePromptEditableTarget(element);
    await focusEditable(target);

    await sendRuntimeMessage('FLOW_AUTO_TRUSTED_KEY', { key: 'selectAll' });
    await sleep(80);
    await sendRuntimeMessage('FLOW_AUTO_TRUSTED_KEY', { key: 'backspace' });
    await sleep(80);

    await sendRuntimeMessage('FLOW_AUTO_TRUSTED_INSERT_TEXT', { text: value });
    await sleep(500);

    if (!readEditableText(target).includes(String(value))) {
      await sendRuntimeMessage('FLOW_AUTO_TRUSTED_TYPE_TEXT', { text: value });
      await sleep(500);
    }
    if (!readEditableText(target).includes(String(value))) {
      throw new Error('Flow prompt input did not accept the prompt text.');
    }
  }

  function resolvePromptEditableTarget(element) {
    const candidates = [element]
      .concat(queryAllDeep('textarea,input,[contenteditable="true"],[role="textbox"]', element))
      .filter(Boolean)
      .filter(isVisible)
      .map((candidate) => ({
        element: candidate,
        score: scorePromptEditableTarget(candidate)
      }))
      .sort((a, b) => b.score - a.score);

    return candidates.length ? candidates[0].element : element;
  }

  function scorePromptEditableTarget(element) {
    const rect = element.getBoundingClientRect();
    let score = 0;
    if (element.tagName.toLowerCase() === 'textarea' || element.tagName.toLowerCase() === 'input') {
      score += 5000;
    }
    if (element.isContentEditable) {
      score += 4000;
    }
    if (element.getAttribute('role') === 'textbox') {
      score += 2000;
    }
    if (element.children.length === 0) {
      score += 600;
    }
    score -= element.children.length * 250;
    score -= rect.width * 0.05;
    score -= rect.height * 0.05;
    return score;
  }

  async function focusEditable(element) {
    await trustedClickElementAt(element, 0.12, 0.5);
    element.focus();
  }

  function clearEditable(element) {
    focusEditable(element);

    if (isTextControl(element)) {
      setNativeValue(element, '');
      dispatchEditEvents(element, '', 'deleteContentBackward');
      return;
    }

    selectEditableContents(element);
    document.execCommand && document.execCommand('delete', false, null);
    element.textContent = '';
    dispatchEditEvents(element, '', 'deleteContentBackward');
  }

  function insertPromptText(element, value) {
    const text = String(value || '');
    focusEditable(element);

    if (isTextControl(element)) {
      setNativeValue(element, text);
      dispatchEditEvents(element, text, 'insertText');
      return;
    }

    const inserted = document.execCommand && document.execCommand('insertText', false, text);
    if (!inserted || !readEditableText(element).includes(text)) {
      element.textContent = text;
    }
    dispatchEditEvents(element, text, 'insertText');
  }

  function isTextControl(element) {
    const tag = element.tagName.toLowerCase();
    return tag === 'textarea' || tag === 'input';
  }

  function setNativeValue(element, value) {
    const prototype = element.tagName.toLowerCase() === 'textarea'
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value');
    if (descriptor && descriptor.set) {
      descriptor.set.call(element, value);
    } else {
      element.value = value;
    }
  }

  function dispatchEditEvents(element, value, inputType) {
    try {
      element.dispatchEvent(new InputEvent('beforeinput', {
        bubbles: true,
        cancelable: true,
        inputType,
        data: inputType === 'insertText' ? value : null
      }));
    } catch (error) {
      // Some pages override InputEvent construction; the plain input event below is the fallback.
    }

    element.dispatchEvent(new InputEvent('input', {
      bubbles: true,
      cancelable: true,
      inputType,
      data: inputType === 'insertText' ? value : null
    }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function readEditableText(element) {
    if (isTextControl(element)) {
      return element.value || '';
    }

    return element.innerText || element.textContent || '';
  }

  function selectEditableContents(element) {
    element.focus();
    const selection = window.getSelection();
    if (!selection) {
      return;
    }

    const range = document.createRange();
    range.selectNodeContents(element);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function findSendButton(input) {
    const composerButton = findComposerSendButton(input);
    if (composerButton) {
      return composerButton;
    } else {
      return findScoredSendButton(input) || findButtonNearComposerRightEdge(input);
    }
  }

  function findScoredSendButton(input) {
    const inputRect = input.getBoundingClientRect();
    const candidates = queryAllDeep('button,[role="button"],[aria-label]')
      .filter(isVisible)
      .map((element) => ({
        element,
        score: scoreSendButton(element, inputRect)
      }))
      .filter((candidate) => candidate.score > 0)
      .sort((a, b) => b.score - a.score);

    if (candidates.length) {
      return candidates[0].element;
    }

    return null;
  }

  async function waitForSendButton(input, timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const button = findSendButton(input);
      if (button && !isDisabled(button)) {
        return button;
      }
      await sleep(150);
    }

    return findSendButton(input);
  }

  async function submitPrompt(input) {
    const button = await waitForSendButton(input, 5000);
    if (button && !isDisabled(button)) {
      await trustedClickElement(button);
      return true;
    }

    throw new Error('Flow send button did not become ready after filling the prompt.');
  }

  function scoreSendButton(element, inputRect) {
    const rect = element.getBoundingClientRect();
    const text = [
      element.getAttribute('aria-label'),
      element.getAttribute('title'),
      element.textContent
    ].filter(Boolean).join(' ').toLowerCase();

    const overlapsVertically = rect.bottom >= inputRect.top && rect.top <= inputRect.bottom;
    const isRightOfInputCenter = rect.left > inputRect.left + inputRect.width * 0.55;
    let score = 0;

    if (/send|submit|generate|create|发送|提交|生成|创建/.test(text)) {
      score += 900;
    }
    if (overlapsVertically) {
      score += 250;
    }
    if (isRightOfInputCenter) {
      score += 250;
    }
    if (rect.width <= 90 && rect.height <= 90) {
      score += 100;
    }
    if (/add|upload|menu|plus|新增|上传|菜单/.test(text)) {
      score -= 600;
    }
    if (isDisabled(element)) {
      score -= 900;
    }

    return score;
  }

  function normalizeChoiceText(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[\s\p{P}\p{S}]+/gu, '');
  }

  function findComposerSendButton(input) {
    const composer = findComposerContainer(input);
    if (!composer) {
      return null;
    }

    const composerRect = composer.getBoundingClientRect();
    const buttons = queryAllDeep('button,[role="button"]', composer)
      .filter(isVisible)
      .filter((element) => !isDisabled(element))
      .map((element) => ({
        element,
        rect: element.getBoundingClientRect(),
        text: normalizeText(element.textContent)
      }))
      .filter((candidate) => {
        const compact = candidate.rect.width <= 96 && candidate.rect.height <= 96;
        const nearRight = candidate.rect.left > composerRect.left + composerRect.width * 0.75;
        const notModel = !/banana|nano|x[1-4]|1x|16:9|4:3|1:1|3:4|9:16/.test(candidate.text);
        return compact && nearRight && notModel;
      })
      .sort((a, b) => b.rect.right - a.rect.right);

    return buttons.length ? buttons[0].element : null;
  }

  function findButtonNearComposerRightEdge(input) {
    const composer = findComposerContainer(input);
    const rect = composer
      ? composer.getBoundingClientRect()
      : input.getBoundingClientRect();
    const points = [
      [rect.right - 32, rect.top + rect.height / 2],
      [rect.right - 40, rect.bottom - 32],
      [rect.right - 56, rect.top + rect.height / 2]
    ];

    for (const point of points) {
      const element = document.elementFromPoint(point[0], point[1]);
      const button = closestClickable(element);
      if (button && isVisible(button) && !isDisabled(button)) {
        return button;
      }
    }

    return null;
  }

  function findComposerContainer(input) {
    const inputRect = input.getBoundingClientRect();
    let current = input.parentElement;
    let best = null;

    while (current && current !== document.body) {
      const rect = current.getBoundingClientRect();
      const containsInput = rect.left <= inputRect.left &&
        rect.right >= inputRect.right &&
        rect.top <= inputRect.top &&
        rect.bottom >= inputRect.bottom;
      const isComposerSized = rect.width >= Math.max(520, inputRect.width + 160) &&
        rect.height <= 180 &&
        rect.bottom > window.innerHeight * 0.65;

      if (containsInput && isComposerSized) {
        best = current;
      }

      current = current.parentElement;
    }

    return best || input.parentElement;
  }

  function closestClickable(element) {
    let current = element;
    while (current && current !== document.body) {
      const isButton = current.tagName && current.tagName.toLowerCase() === 'button';
      const isRoleButton = current.getAttribute && current.getAttribute('role') === 'button';
      if (isButton || isRoleButton) {
        return current;
      }
      current = current.parentElement;
    }
    return null;
  }

  async function trustedClickElement(element) {
    await trustedClickElementAt(element, 0.5, 0.5);
  }

  async function trustedClickElementAt(element, xFraction, yFraction) {
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width * xFraction;
    const y = rect.top + rect.height * yFraction;
    await sendRuntimeMessage('FLOW_AUTO_TRUSTED_CLICK', { x, y });
  }

  function isDisabled(element) {
    return element.disabled ||
      element.getAttribute('aria-disabled') === 'true' ||
      element.getAttribute('disabled') !== null;
  }

  async function waitForNewImages(options) {
    const timeoutMs = options.timeoutMs;
    const quietMs = Math.max(2500, Number(options.quietMs) || 3500);
    const firstImageDeadline = Date.now() + timeoutMs;
    const generationDeadline = Date.now() + timeoutMs;
    const found = new Set();
    const seen = new Set();
    let lastFoundAt = 0;
    const beforeImages = options.beforeImages || new Set();
    const rememberUrl = (url) => {
      if (!beforeImages.has(url) && !seen.has(url)) {
        seen.add(url);
        found.add(url);
        lastFoundAt = Date.now();
      }
    };
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node && node.nodeType === Node.ELEMENT_NODE) {
            for (const url of collectMediaUrlsFromRoot(node)) {
              rememberUrl(url);
            }
          }
        }

        if (mutation.type === 'attributes' && mutation.target && mutation.target.nodeType === Node.ELEMENT_NODE) {
          for (const url of collectMediaUrlsFromRoot(mutation.target)) {
            rememberUrl(url);
          }
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'srcset', 'style', 'class']
    });

    try {
      while (!state.stopRequested) {
        await waitIfPaused();
        const promptError = findPromptRequiredError();
        if (promptError) {
          throw new Error(`Flow rejected the prompt input: ${promptError}`);
        }

        for (const url of collectMediaUrlsFromDocument()) {
          rememberUrl(url);
        }

        const generationInProgress = isGenerationInProgress();
        if (found.size > 0 && !generationInProgress && Date.now() - lastFoundAt >= quietMs) {
          break;
        }

        if (found.size > 0 && generationInProgress && Date.now() >= generationDeadline) {
          throw new Error('Flow was still generating after timeout; no partial images were downloaded.');
        }

        if (found.size === 0 && Date.now() >= firstImageDeadline) {
          break;
        }

        await sleep(found.size > 0 ? 500 : 1000);
      }
    } finally {
      observer.disconnect();
    }

    return Array.from(found);
  }

  function isGenerationInProgress() {
    const progressElements = queryAllDeep([
      '[aria-busy="true"]',
      '[role="progressbar"]',
      'progress',
      '[class*="spinner" i]',
      '[class*="loading" i]',
      '[class*="progress" i]',
      '[aria-label*="loading" i]',
      '[aria-label*="generating" i]',
      '[aria-label*="processing" i]'
    ].join(','))
      .filter(isVisible)
      .filter(isUsableProgressSignal);

    if (progressElements.length) {
      return true;
    }

    return queryAllDeep('[role="status"],[aria-live],button,span,div')
      .filter(isVisible)
      .some((element) => {
        const rect = element.getBoundingClientRect();
        const text = normalizeText([
          element.getAttribute('aria-label'),
          element.getAttribute('title'),
          element.textContent
        ].filter(Boolean).join(' '));

        return text.length > 0 &&
          text.length <= 220 &&
          rect.width <= Math.max(900, window.innerWidth * 0.9) &&
          rect.height <= Math.max(260, window.innerHeight * 0.45) &&
          textIndicatesGeneration(text);
      });
  }

  function isUsableProgressSignal(element) {
    const rect = element.getBoundingClientRect();
    const viewportArea = Math.max(1, window.innerWidth * window.innerHeight);
    const elementArea = rect.width * rect.height;
    if (elementArea > viewportArea * 0.65) {
      return false;
    }

    if (element.getAttribute('aria-busy') === 'true' ||
      element.getAttribute('role') === 'progressbar' ||
      element.tagName.toLowerCase() === 'progress') {
      return true;
    }

    const signal = normalizeText([
      element.className,
      element.getAttribute('aria-label'),
      element.getAttribute('title'),
      element.textContent
    ].filter(Boolean).join(' '));

    return textIndicatesGeneration(signal) || /spinner|loading|progress/.test(signal);
  }

  function textIndicatesGeneration(text) {
    return /generating|creating|rendering|processing|please wait|in progress|正在生成|生成中|正在创建|创建中|正在处理|处理中|请稍候|正在加载/.test(text);
  }

  function collectMediaSnapshot() {
    return new Set(collectMediaUrlsFromDocument());
  }

  function collectMediaUrlsFromDocument() {
    const urls = new Set();
    for (const candidate of collectMediaCandidates(document)) {
      if (candidate.url) {
        urls.add(candidate.url);
      }
    }
    return Array.from(urls);
  }

  function collectMediaUrlsFromRoot(root) {
    return collectMediaCandidates(root).map((candidate) => candidate.url).filter(Boolean);
  }

  function inferImageExtension(url) {
    const dataMatch = /^data:image\/([a-z0-9.+-]+)/i.exec(url);
    if (dataMatch) {
      return normalizeExtension(dataMatch[1]);
    }

    try {
      const parsed = new URL(url);
      const pathMatch = /\.([a-z0-9]{3,5})(?:$|[?#])/i.exec(parsed.pathname);
      if (pathMatch) {
        return normalizeExtension(pathMatch[1]);
      }
    } catch (error) {
      return 'png';
    }

    return 'png';
  }

  function normalizeExtension(extension) {
    const clean = String(extension || '').toLowerCase().replace('jpeg', 'jpg');
    return ['png', 'jpg', 'webp', 'gif'].includes(clean) ? clean : 'png';
  }

  function collectMediaCandidates(root) {
    const scope = root || document;
    const nodes = new Set();
    for (const selector of [
      'img',
      'picture source',
      'video',
      '[style*="background-image"]',
      'canvas'
    ]) {
      if (scope.matches && scope.matches(selector)) {
        nodes.add(scope);
      }
      for (const element of queryAllDeep(selector, scope)) {
        nodes.add(element);
      }
    }

    const candidates = [];
    for (const element of nodes) {
      const candidate = extractMediaCandidate(element);
      if (candidate) {
        candidates.push(candidate);
      }
    }

    return candidates;
  }

  function extractMediaCandidate(element) {
    if (!element || !isVisible(element)) {
      return null;
    }

    const rect = element.getBoundingClientRect();
    const tag = element.tagName.toLowerCase();
    const url = extractMediaUrl(element);
    if (!url || !isLikelyGeneratedImage(url)) {
      return null;
    }

    const naturalOk =
      (tag === 'img' &&
        element.complete &&
        element.naturalWidth >= 128 &&
        element.naturalHeight >= 128) ||
      tag === 'canvas' ||
      rect.width >= 96 ||
      rect.height >= 96;

    if (!naturalOk) {
      return null;
    }

    return {
      url,
      rect,
      score: rect.width * rect.height
    };
  }

  function extractMediaUrl(element) {
    const tag = element.tagName.toLowerCase();
    if (tag === 'img') {
      return element.currentSrc || element.src || '';
    }

    if (tag === 'source') {
      return parseSrcset(element.getAttribute('srcset')) || '';
    }

    if (tag === 'video') {
      return element.currentSrc || element.poster || '';
    }

    if (tag === 'canvas') {
      try {
        return element.toDataURL('image/png');
      } catch (error) {
        return '';
      }
    }

    const style = window.getComputedStyle(element);
    const background = style.backgroundImage || element.style.backgroundImage || '';
    const match = /url\(["']?(.+?)["']?\)/i.exec(background);
    return match ? match[1] : '';
  }

  function parseSrcset(srcset) {
    if (!srcset) {
      return '';
    }

    const first = String(srcset).split(',')[0];
    if (!first) {
      return '';
    }

    return first.trim().split(/\s+/)[0] || '';
  }

  function isLikelyGeneratedImage(src) {
    if (!src) {
      return false;
    }
    if (/chrome-extension:|favicon|sprite|icon|avatar|logo/i.test(src)) {
      return false;
    }
    if (/data:image\/svg/i.test(src)) {
      return false;
    }
    return /^https?:|^blob:|^data:image\//i.test(src);
  }

  function findPromptRequiredError() {
    const candidates = queryAllDeep('[role="alert"],[aria-live]')
      .filter(isVisible)
      .map((element) => normalizeText(element.textContent))
      .filter((text) => text && text.length <= 80);

    const exactMessage = candidates.find((text) => /必须提供提示/.test(text));
    if (exactMessage) {
      return exactMessage;
    }

    const message = candidates.find((text) => /必须提供提示|provide.*prompt|required.*prompt/i.test(text));
    return message || '';
  }

  function findGenerationFailure() {
    const candidates = queryAllDeep('[role="alert"],[aria-live],div')
      .filter(isVisible)
      .map((element) => normalizeText(element.textContent))
      .filter((text) => text && text.length <= 160);

    const message = candidates.find((text) => /失败|违反|政策|failed|policy|violat/i.test(text));
    return message || '';
  }

  function queryAllDeep(selector, root) {
    const scope = root || document;
    const results = Array.from(scope.querySelectorAll(selector));
    const allElements = Array.from(scope.querySelectorAll('*'));

    for (const element of allElements) {
      if (element.shadowRoot) {
        results.push(...queryAllDeep(selector, element.shadowRoot));
      }
    }

    return results;
  }

  function isVisible(element) {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return rect.width > 0 &&
      rect.height > 0 &&
      style.visibility !== 'hidden' &&
      style.display !== 'none' &&
      Number(style.opacity) !== 0;
  }

  function normalizeText(value) {
    return String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  async function waitIfPaused() {
    while (state.paused && !state.stopRequested) {
      await sleep(500);
    }
  }

  async function waitWithPause(ms) {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline && !state.stopRequested) {
      await waitIfPaused();
      await sleep(Math.min(500, deadline - Date.now()));
    }
  }

  function sendRuntimeMessage(type, payload) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ type, payload }, (response) => {
        const error = chrome.runtime.lastError;
        if (error) {
          reject(new Error(error.message));
          return;
        }
        if (!response || !response.ok) {
          reject(new Error(response && response.error ? response.error : 'Runtime message failed.'));
          return;
        }
        resolve(response);
      });
    });
  }

  async function publishStatus(status, message) {
    await chrome.storage.local.set({
      flowAutoStatus: {
        status,
        message,
        batchId: state.currentBatch,
        updatedAt: Date.now()
      }
    });
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
})();
