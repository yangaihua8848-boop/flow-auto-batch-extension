importScripts('shared.js');

const shared = globalThis.FlowAutoShared;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') {
    return false;
  }

  if (message.type === 'FLOW_AUTO_DOWNLOAD_PROMPT') {
    downloadPrompt(message.payload)
      .then((downloadId) => sendResponse({ ok: true, downloadId }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === 'FLOW_AUTO_DOWNLOAD_IMAGE') {
    downloadImage(message.payload)
      .then((downloadId) => sendResponse({ ok: true, downloadId }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  return false;
});

async function downloadPrompt(payload) {
  const text = String(payload.prompt || '');
  const url = 'data:text/plain;charset=utf-8,' + encodeURIComponent(text);
  const filename = shared.buildDownloadPath(
    payload.batchId,
    payload.promptIndex,
    'prompt.txt',
    payload.rootFolder
  );

  return downloadUrl(url, filename, 'overwrite');
}

async function downloadImage(payload) {
  if (!payload.url) {
    throw new Error('Missing image URL.');
  }

  const filename = shared.buildDownloadPath(
    payload.batchId,
    payload.promptIndex,
    payload.filename || `image-${payload.imageIndex || 1}.png`,
    payload.rootFolder
  );

  return downloadUrl(payload.url, filename, 'uniquify');
}

function downloadUrl(url, filename, conflictAction) {
  return new Promise((resolve, reject) => {
    chrome.downloads.download(
      {
        url,
        filename,
        saveAs: false,
        conflictAction
      },
      (downloadId) => {
        const error = chrome.runtime.lastError;
        if (error) {
          reject(new Error(error.message));
          return;
        }

        resolve(downloadId);
      }
    );
  });
}
