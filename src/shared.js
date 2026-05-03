(function initShared(root) {
  const ROOT_FOLDER = 'Flow-Auto';
  const INVALID_PATH_CHARS = /[\\/:*?"<>|\u0000-\u001f]/g;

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

  const api = {
    ROOT_FOLDER,
    splitPromptLines,
    formatBatchId,
    sanitizePathSegment,
    buildPromptFolder,
    buildDownloadPath
  };

  root.FlowAutoShared = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
