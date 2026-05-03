(function initShared(root) {
  const ROOT_FOLDER = 'Flow-Auto';
  const INVALID_PATH_CHARS = /[\\/:*?"<>|\u0000-\u001f]/g;
  const MODEL_OPTIONS = ['Nano Banana 2', 'Nano Banana Pro'];
  const ASPECT_RATIO_OPTIONS = ['16:9', '4:3', '1:1', '3:4', '9:16'];
  const IMAGE_COUNT_OPTIONS = [1, 2, 3, 4];

  function splitPromptLines(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function pad3(value) {
    return String(value).padStart(3, '0');
  }

  function formatBatchId(date) {
    const value = date || new Date();
    return [
      value.getFullYear(),
      pad2(value.getMonth() + 1),
      pad2(value.getDate())
    ].join('-') + '_' + [
      pad2(value.getHours()),
      pad2(value.getMinutes()),
      pad2(value.getSeconds())
    ].join('-');
  }

  function sanitizePathSegment(segment) {
    const clean = String(segment || '')
      .trim()
      .replace(INVALID_PATH_CHARS, '_')
      .replace(/\s+/g, ' ');

    return clean || 'untitled';
  }

  function buildPromptFolder(batchId, promptIndex, rootFolder) {
    return [
      sanitizePathSegment(rootFolder || ROOT_FOLDER),
      sanitizePathSegment(batchId),
      pad3(promptIndex)
    ].join('/');
  }

  function buildDownloadPath(batchId, promptIndex, filename, rootFolder) {
    return [
      buildPromptFolder(batchId, promptIndex, rootFolder),
      sanitizePathSegment(filename)
    ].join('/');
  }

  function normalizeOption(value, options, fallback) {
    return options.includes(value) ? value : fallback;
  }

  function normalizeBatchConfig(input, date) {
    const config = input || {};
    const imageCount = Number(config.imageCount);

    return {
      prompts: Array.isArray(config.prompts)
        ? config.prompts.map((prompt) => String(prompt).trim()).filter(Boolean)
        : splitPromptLines(config.promptsText),
      batchId: config.batchId || formatBatchId(date || new Date()),
      rootFolder: sanitizePathSegment(config.rootFolder || ROOT_FOLDER),
      model: normalizeOption(config.model, MODEL_OPTIONS, MODEL_OPTIONS[1]),
      aspectRatio: normalizeOption(config.aspectRatio, ASPECT_RATIO_OPTIONS, ASPECT_RATIO_OPTIONS[0]),
      imageCount: IMAGE_COUNT_OPTIONS.includes(imageCount) ? imageCount : 4,
      delayMs: Math.max(5, Number(config.delaySeconds || config.delayMs / 1000) || 30) * 1000,
      timeoutMs: Math.max(30, Number(config.timeoutSeconds || config.timeoutMs / 1000) || 180) * 1000
    };
  }

  function buildFlowSelectionPlan(config) {
    const normalized = normalizeBatchConfig({
      prompts: ['placeholder'],
      model: config && config.model,
      aspectRatio: config && config.aspectRatio,
      imageCount: config && config.imageCount
    });

    return [
      { type: 'mode', label: '图片' },
      { type: 'aspectRatio', label: normalized.aspectRatio },
      { type: 'imageCount', label: formatImageCountLabel(normalized.imageCount) },
      { type: 'model', label: normalized.model }
    ];
  }

  function formatImageCountLabel(imageCount) {
    return imageCount === 1 ? '1x' : `x${imageCount}`;
  }

  const api = {
    ROOT_FOLDER,
    MODEL_OPTIONS,
    ASPECT_RATIO_OPTIONS,
    IMAGE_COUNT_OPTIONS,
    splitPromptLines,
    formatBatchId,
    sanitizePathSegment,
    buildPromptFolder,
    buildDownloadPath,
    normalizeBatchConfig,
    buildFlowSelectionPlan,
    formatImageCountLabel
  };

  root.FlowAutoShared = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
