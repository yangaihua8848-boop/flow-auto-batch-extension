importScripts('shared.js');

const shared = globalThis.FlowAutoShared;
const attachedTabs = new Set();
const DOWNLOAD_RETRY_COUNT = 3;
const DOWNLOAD_RETRY_DELAY_MS = 750;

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

  if (message.type === 'FLOW_AUTO_TRUSTED_TYPE_TEXT') {
    trustedTypeText(sender.tab && sender.tab.id, message.payload)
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

  return downloadUrlWithRetries(payload.url, filename, 'uniquify');
}

async function downloadUrlWithRetries(url, filename, conflictAction) {
  let lastError = null;
  for (let attempt = 1; attempt <= DOWNLOAD_RETRY_COUNT; attempt += 1) {
    try {
      return await downloadUrl(url, filename, conflictAction);
    } catch (error) {
      lastError = error;
      if (attempt < DOWNLOAD_RETRY_COUNT) {
        await sleep(DOWNLOAD_RETRY_DELAY_MS * attempt);
      }
    }
  }

  throw lastError || new Error('Download failed.');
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

        waitForDownloadCompletion(downloadId)
          .then(() => resolve(downloadId))
          .catch(reject);
      }
    );
  });
}

function waitForDownloadCompletion(downloadId) {
  return new Promise((resolve, reject) => {
    if (!downloadId) {
      reject(new Error('Chrome did not return a download id.'));
      return;
    }

    chrome.downloads.search({ id: downloadId }, (items) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }

      const item = items && items[0];
      if (item && item.state === 'complete') {
        resolve();
        return;
      }
      if (item && item.state === 'interrupted') {
        reject(new Error(item.error || 'Download was interrupted.'));
        return;
      }

      const onChanged = (delta) => {
        if (delta.id !== downloadId) {
          return;
        }

        if (delta.state && delta.state.current === 'complete') {
          chrome.downloads.onChanged.removeListener(onChanged);
          resolve();
          return;
        }

        if (delta.error || (delta.state && delta.state.current === 'interrupted')) {
          chrome.downloads.onChanged.removeListener(onChanged);
          reject(new Error(delta.error && delta.error.current ? delta.error.current : 'Download was interrupted.'));
        }
      };

      chrome.downloads.onChanged.addListener(onChanged);
    });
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

async function trustedTypeText(tabId, payload) {
  if (!tabId) {
    throw new Error('Missing active tab id.');
  }

  await ensureDebugger(tabId);
  const text = String(payload && payload.text ? payload.text : '');
  for (const char of Array.from(text)) {
    await dispatchTextCharacter(tabId, char);
    await sleep(15);
  }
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
    return;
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

async function dispatchTextCharacter(tabId, char) {
  const key = describePrintableKey(char);
  await sendDebuggerCommand(tabId, 'Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: key.key,
    code: key.code,
    windowsVirtualKeyCode: key.keyCode,
    nativeVirtualKeyCode: key.keyCode,
    modifiers: key.modifiers,
    text: char,
    unmodifiedText: char
  });
  await sendDebuggerCommand(tabId, 'Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: key.key,
    code: key.code,
    windowsVirtualKeyCode: key.keyCode,
    nativeVirtualKeyCode: key.keyCode,
    modifiers: key.modifiers
  });
}

function describePrintableKey(char) {
  if (char === ' ') {
    return { key: ' ', code: 'Space', keyCode: 32, modifiers: 0 };
  }

  if (/^[a-z]$/i.test(char)) {
    const upper = char.toUpperCase();
    return {
      key: char,
      code: `Key${upper}`,
      keyCode: upper.charCodeAt(0),
      modifiers: char === upper ? 8 : 0
    };
  }

  if (/^[0-9]$/.test(char)) {
    return {
      key: char,
      code: `Digit${char}`,
      keyCode: char.charCodeAt(0),
      modifiers: 0
    };
  }

  return {
    key: char,
    code: '',
    keyCode: 0,
    modifiers: 0
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
