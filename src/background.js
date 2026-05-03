importScripts('shared.js');

const shared = globalThis.FlowAutoShared;
const attachedTabs = new Set();

enableSidePanelBehavior();

chrome.runtime.onInstalled.addListener(() => {
  enableSidePanelBehavior();
});

chrome.runtime.onStartup.addListener(() => {
  enableSidePanelBehavior();
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') {
    return false;
  }

  if (message.type === 'FLOW_AUTO_DOWNLOAD_IMAGE') {
    downloadImage(message.payload)
      .then((downloadId) => sendResponse({ ok: true, downloadId }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === 'FLOW_AUTO_TRUSTED_CLICK') {
    trustedClick(sender.tab && sender.tab.id, message.payload)
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === 'FLOW_AUTO_TRUSTED_INSERT_TEXT') {
    trustedInsertText(sender.tab && sender.tab.id, message.payload)
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === 'FLOW_AUTO_TRUSTED_KEY') {
    trustedKey(sender.tab && sender.tab.id, message.payload)
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  return false;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  if (!attachedTabs.has(tabId)) {
    return;
  }

  chrome.debugger.detach({ tabId }, () => {
    attachedTabs.delete(tabId);
  });
});

function enableSidePanelBehavior() {
  if (!chrome.sidePanel || !chrome.sidePanel.setPanelBehavior) {
    return;
  }

  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }, () => {
    void chrome.runtime.lastError;
  });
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

async function trustedClick(tabId, payload) {
  if (!tabId) {
    throw new Error('Missing active tab id.');
  }

  const x = Number(payload && payload.x);
  const y = Number(payload && payload.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error('Missing click coordinates.');
  }

  await ensureDebugger(tabId);
  await sendDebuggerCommand(tabId, 'Input.dispatchMouseEvent', {
    type: 'mouseMoved',
    x,
    y,
    button: 'none'
  });
  await sendDebuggerCommand(tabId, 'Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x,
    y,
    button: 'left',
    buttons: 1,
    clickCount: 1
  });
  await sendDebuggerCommand(tabId, 'Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x,
    y,
    button: 'left',
    buttons: 0,
    clickCount: 1
  });
}

async function trustedInsertText(tabId, payload) {
  if (!tabId) {
    throw new Error('Missing active tab id.');
  }

  await ensureDebugger(tabId);
  await sendDebuggerCommand(tabId, 'Input.insertText', {
    text: String(payload && payload.text ? payload.text : '')
  });
}

async function trustedKey(tabId, payload) {
  if (!tabId) {
    throw new Error('Missing active tab id.');
  }

  const key = String(payload && payload.key ? payload.key : '');
  await ensureDebugger(tabId);

  if (key === 'selectAll') {
    await dispatchKey(tabId, 'rawKeyDown', 'a', 'KeyA', 65, 2);
    await dispatchKey(tabId, 'keyUp', 'a', 'KeyA', 65, 2);
    return;
  }

  if (key === 'backspace') {
    await dispatchKey(tabId, 'rawKeyDown', 'Backspace', 'Backspace', 8, 0);
    await dispatchKey(tabId, 'keyUp', 'Backspace', 'Backspace', 8, 0);
    return;
  }

  if (key === 'enter') {
    await dispatchKey(tabId, 'rawKeyDown', 'Enter', 'Enter', 13, 0);
    await dispatchKey(tabId, 'keyUp', 'Enter', 'Enter', 13, 0);
  }
}

async function dispatchKey(tabId, type, key, code, keyCode, modifiers) {
  await sendDebuggerCommand(tabId, 'Input.dispatchKeyEvent', {
    type,
    key,
    code,
    windowsVirtualKeyCode: keyCode,
    nativeVirtualKeyCode: keyCode,
    modifiers
  });
}

function ensureDebugger(tabId) {
  if (attachedTabs.has(tabId)) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    chrome.debugger.attach({ tabId }, '1.3', () => {
      const error = chrome.runtime.lastError;
      if (error && !/Another debugger is already attached/i.test(error.message)) {
        reject(new Error(error.message));
        return;
      }

      attachedTabs.add(tabId);
      resolve();
    });
  });
}

function sendDebuggerCommand(tabId, method, params) {
  return new Promise((resolve, reject) => {
    chrome.debugger.sendCommand({ tabId }, method, params, (result) => {
      const error = chrome.runtime.lastError;
      if (error) {
        attachedTabs.delete(tabId);
        reject(new Error(error.message));
        return;
      }

      resolve(result);
    });
  });
}
