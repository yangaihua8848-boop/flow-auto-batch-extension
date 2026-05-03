(function initPopup() {
  const shared = globalThis.FlowAutoShared;
  const elements = {
    promptText: document.getElementById('promptText'),
    txtFile: document.getElementById('txtFile'),
    model: document.getElementById('model'),
    imageCount: document.getElementById('imageCount'),
    quality: document.getElementById('quality'),
    rootFolder: document.getElementById('rootFolder'),
    delaySeconds: document.getElementById('delaySeconds'),
    timeoutSeconds: document.getElementById('timeoutSeconds'),
    startButton: document.getElementById('startButton'),
    pauseButton: document.getElementById('pauseButton'),
    resumeButton: document.getElementById('resumeButton'),
    stopButton: document.getElementById('stopButton'),
    status: document.getElementById('status')
  };

  restoreSettings();
  refreshStoredStatus();

  elements.txtFile.addEventListener('change', handleTxtUpload);
  elements.startButton.addEventListener('click', startBatch);
  elements.pauseButton.addEventListener('click', () => sendControlMessage('FLOW_AUTO_PAUSE'));
  elements.resumeButton.addEventListener('click', () => sendControlMessage('FLOW_AUTO_RESUME'));
  elements.stopButton.addEventListener('click', () => sendControlMessage('FLOW_AUTO_STOP'));

  for (const element of [
    elements.model,
    elements.imageCount,
    elements.quality,
    elements.rootFolder,
    elements.delaySeconds,
    elements.timeoutSeconds
  ]) {
    element.addEventListener('change', saveSettings);
  }

  async function handleTxtUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) {
      return;
    }

    elements.promptText.value = await file.text();
    showStatus(`Loaded ${file.name}`);
  }

  async function startBatch() {
    const prompts = shared.splitPromptLines(elements.promptText.value);
    if (!prompts.length) {
      showStatus('请先输入提示词，或导入 TXT 文件。');
      return;
    }

    const payload = {
      prompts,
      batchId: shared.formatBatchId(new Date()),
      rootFolder: shared.sanitizePathSegment(elements.rootFolder.value || shared.ROOT_FOLDER),
      model: elements.model.value.trim(),
      imageCount: Number(elements.imageCount.value),
      quality: elements.quality.value,
      delayMs: Math.max(5, Number(elements.delaySeconds.value) || 30) * 1000,
      timeoutMs: Math.max(30, Number(elements.timeoutSeconds.value) || 180) * 1000
    };

    await saveSettings();
    const response = await sendMessageToActiveTab('FLOW_AUTO_START', payload);
    if (response.ok) {
      showStatus(`已开始：${prompts.length} 条提示词\n批次：${payload.batchId}`);
    } else {
      showStatus(response.error || '启动失败。');
    }
  }

  async function sendControlMessage(type) {
    const response = await sendMessageToActiveTab(type, {});
    showStatus(response.ok ? '命令已发送。' : response.error || '命令发送失败。');
  }

  async function sendMessageToActiveTab(type, payload) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (!tab || !tab.id) {
      return { ok: false, error: '没有找到当前标签页。' };
    }

    if (!/^https:\/\/labs\.google\//.test(tab.url || '')) {
      return { ok: false, error: '请先打开 labs.google 的 Flow 项目页面。' };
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

  async function saveSettings() {
    await chrome.storage.local.set({
      flowAutoPopupSettings: {
        model: elements.model.value,
        imageCount: elements.imageCount.value,
        quality: elements.quality.value,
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
