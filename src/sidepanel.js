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
    showStatus(`Loaded: ${file.name}`);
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
      showStatus('Add prompts or import a TXT file first.');
      return;
    }

    await saveSettings();
    const response = await sendMessageToActiveTab('FLOW_AUTO_START', payload);
    if (response.ok) {
      showStatus(`Started: ${payload.prompts.length} prompt(s)\nBatch: ${payload.batchId}`);
    } else {
      showStatus(response.error || 'Start failed.');
    }
  }

  async function sendControlMessage(type) {
    const response = await sendMessageToActiveTab(type, {});
    showStatus(response.ok ? 'Command sent.' : response.error || 'Command failed.');
  }

  async function sendMessageToActiveTab(type, payload) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (!tab || !tab.id) {
      return { ok: false, error: 'No active tab found.' };
    }

    if (!/^https:\/\/labs\.google\//.test(tab.url || '')) {
      return { ok: false, error: 'Open a labs.google Flow page first.' };
    }

    try {
      return await chrome.tabs.sendMessage(tab.id, { type, payload });
    } catch (error) {
      return {
        ok: false,
        error: 'Could not connect to the page script. Refresh Flow and try again.'
      };
    }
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
