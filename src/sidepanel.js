(function initSidePanel() {
  const shared = globalThis.FlowAutoShared;
  const elements = {
    promptText: document.getElementById('promptText'),
    txtFile: document.getElementById('txtFile'),
    model: document.getElementById('model'),
    aspectRatio: document.getElementById('aspectRatio'),
    imageCount: document.getElementById('imageCount'),
    rootFolder: document.getElementById('rootFolder'),
    delaySeconds: document.getElementById('delaySeconds'),
    timeoutSeconds: document.getElementById('timeoutSeconds'),
    startButton: document.getElementById('startButton'),
    pauseButton: document.getElementById('pauseButton'),
    resumeButton: document.getElementById('resumeButton'),
    stopButton: document.getElementById('stopButton'),
    refreshButton: document.getElementById('refreshButton'),
    status: document.getElementById('status')
  };

  restoreSettings();
  refreshStoredStatus();

  elements.txtFile.addEventListener('change', handleTxtUpload);
  elements.startButton.addEventListener('click', startBatch);
  elements.pauseButton.addEventListener('click', () => sendControlMessage('FLOW_AUTO_PAUSE'));
  elements.resumeButton.addEventListener('click', () => sendControlMessage('FLOW_AUTO_RESUME'));
  elements.stopButton.addEventListener('click', () => sendControlMessage('FLOW_AUTO_STOP'));
  elements.refreshButton.addEventListener('click', refreshActiveTab);

  for (const element of [
    elements.model,
    elements.aspectRatio,
    elements.imageCount,
    elements.rootFolder,
    elements.delaySeconds,
    elements.timeoutSeconds
  ]) {
    element.addEventListener('change', saveSettings);
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local' || !changes.flowAutoStatus) {
      return;
    }

    const next = changes.flowAutoStatus.newValue;
    if (next && next.message) {
      showStatus(next.message);
    }
  });

  async function handleTxtUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) {
      return;
    }

    elements.promptText.value = await file.text();
    showStatus(`已导入：${file.name}`);
  }

  async function startBatch() {
    const payload = shared.normalizeBatchConfig({
      promptsText: elements.promptText.value,
      rootFolder: elements.rootFolder.value,
      model: elements.model.value,
      aspectRatio: elements.aspectRatio.value,
      imageCount: elements.imageCount.value,
      delaySeconds: elements.delaySeconds.value,
      timeoutSeconds: elements.timeoutSeconds.value
    }, new Date());

    if (!payload.prompts.length) {
      showStatus('请先输入提示词，或导入 TXT 文件。');
      return;
    }

    await saveSettings();
    const response = await sendMessageToActiveTab('FLOW_AUTO_START', payload);
    if (response.ok) {
      showStatus(`已开始：${payload.prompts.length} 条提示词\n批次：${payload.batchId}`);
    } else {
      showStatus(response.error || '启动失败。');
    }
  }

  async function sendControlMessage(type) {
    const response = await sendMessageToActiveTab(type, {});
    showStatus(response.ok ? '命令已发送。' : response.error || '命令发送失败。');
  }

  async function refreshActiveTab() {
    const tab = await getActiveTab();
    if (!tab || !tab.id) {
      showStatus('没有找到当前标签页。');
      return;
    }

    if (!/^https:\/\/labs\.google\//.test(tab.url || '')) {
      showStatus('请先打开 labs.google 的 Flow 页面。');
      return;
    }

    chrome.tabs.reload(tab.id, { bypassCache: false }, () => {
      const error = chrome.runtime.lastError;
      showStatus(error ? error.message : '已刷新当前页面。');
    });
  }

  async function sendMessageToActiveTab(type, payload) {
    const tab = await getActiveTab();
    if (!tab || !tab.id) {
      return { ok: false, error: '没有找到当前标签页。' };
    }

    if (!/^https:\/\/labs\.google\//.test(tab.url || '')) {
      return { ok: false, error: '请先打开 labs.google 的 Flow 页面。' };
    }

    try {
      return await chrome.tabs.sendMessage(tab.id, { type, payload });
    } catch (error) {
      return {
        ok: false,
        error: '无法连接页面脚本。刷新 Flow 页面后再试。'
      };
    }
  }

  async function getActiveTab() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    return tabs[0];
  }

  async function saveSettings() {
    await chrome.storage.local.set({
      flowAutoPopupSettings: {
        model: elements.model.value,
        aspectRatio: elements.aspectRatio.value,
        imageCount: elements.imageCount.value,
        rootFolder: elements.rootFolder.value,
        delaySeconds: elements.delaySeconds.value,
        timeoutSeconds: elements.timeoutSeconds.value
      }
    });
  }

  async function restoreSettings() {
    const result = await chrome.storage.local.get('flowAutoPopupSettings');
    const settings = result.flowAutoPopupSettings;
    if (!settings) {
      return;
    }

    for (const [key, value] of Object.entries(settings)) {
      if (elements[key] && value !== undefined) {
        elements[key].value = value;
      }
    }
  }

  async function refreshStoredStatus() {
    const result = await chrome.storage.local.get('flowAutoStatus');
    const status = result.flowAutoStatus;
    if (status && status.message) {
      showStatus(status.message);
    }
  }

  function showStatus(message) {
    elements.status.textContent = message;
  }
})();
