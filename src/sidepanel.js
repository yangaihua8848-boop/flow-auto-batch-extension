(function initSidePanel() {
  const shared = globalThis.FlowAutoShared;
  const translations = {
    'zh-CN': {
      subtitle: '每一行一个提示词，侧边栏会一直保持打开。',
      settingsButton: '设置',
      refreshButton: '刷新',
      languageLabel: '语言',
      promptLabel: '提示词列表',
      importTxt: '导入 TXT',
      modelLabel: '模型',
      aspectLabel: '画幅',
      imagesLabel: '张数',
      folderLabel: '总文件夹',
      delayLabel: '每条间隔秒',
      waitLabel: '等待生成秒',
      startButton: '开始',
      pauseButton: '暂停',
      resumeButton: '继续',
      stopButton: '停止',
      statusReady: '准备就绪',
      statusLoaded: '已导入',
      statusPromptEmpty: '请先输入提示词，或导入 TXT 文件。',
      statusStarted: '已开始',
      statusBatch: '批次',
      statusCommandSent: '命令已发送。',
      statusCommandFailed: '命令发送失败。',
      statusNoTab: '没有找到当前标签页。',
      statusNotFlow: '请先打开 labs.google 的 Flow 页面。',
      statusConnectFail: '无法连接页面脚本。刷新 Flow 页面后再试。',
      statusStartFail: '启动失败。'
    },
    en: {
      subtitle: 'One prompt per line. The side panel stays open while Flow runs.',
      settingsButton: 'Settings',
      refreshButton: 'Refresh',
      languageLabel: 'Language',
      promptLabel: 'Prompt List',
      importTxt: 'Import TXT',
      modelLabel: 'Model',
      aspectLabel: 'Aspect',
      imagesLabel: 'Images',
      folderLabel: 'Folder',
      delayLabel: 'Delay Sec',
      waitLabel: 'Wait Sec',
      startButton: 'Start',
      pauseButton: 'Pause',
      resumeButton: 'Resume',
      stopButton: 'Stop',
      statusReady: 'Ready',
      statusLoaded: 'Loaded',
      statusPromptEmpty: 'Add prompts or import a TXT file first.',
      statusStarted: 'Started',
      statusBatch: 'Batch',
      statusCommandSent: 'Command sent.',
      statusCommandFailed: 'Command failed.',
      statusNoTab: 'No active tab found.',
      statusNotFlow: 'Open a labs.google Flow page first.',
      statusConnectFail: 'Could not connect to the page script. Refresh Flow and try again.',
      statusStartFail: 'Start failed.'
    }
  };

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
    status: document.getElementById('status'),
    settingsButton: document.getElementById('settingsButton'),
    refreshButton: document.getElementById('refreshButton'),
    settingsPanel: document.getElementById('settingsPanel'),
    languageSelect: document.getElementById('languageSelect')
  };

  const state = {
    language: 'zh-CN'
  };

  bindEvents();
  restoreSettings();
  refreshStoredStatus();

  function bindEvents() {
    elements.txtFile.addEventListener('change', handleTxtUpload);
    elements.startButton.addEventListener('click', startBatch);
    elements.pauseButton.addEventListener('click', () => sendControlMessage('FLOW_AUTO_PAUSE'));
    elements.resumeButton.addEventListener('click', () => sendControlMessage('FLOW_AUTO_RESUME'));
    elements.stopButton.addEventListener('click', () => sendControlMessage('FLOW_AUTO_STOP'));
    elements.settingsButton.addEventListener('click', toggleSettings);
    elements.refreshButton.addEventListener('click', refreshActiveTab);
    elements.languageSelect.addEventListener('change', () => {
      state.language = elements.languageSelect.value;
      saveSettings();
      applyLanguage();
    });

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
  }

  async function handleTxtUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) {
      return;
    }

    elements.promptText.value = await file.text();
    showStatus(`${t('statusLoaded')}: ${file.name}`);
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
      showStatus(t('statusPromptEmpty'));
      return;
    }

    await saveSettings();
    const response = await sendMessageToActiveTab('FLOW_AUTO_START', payload);
    if (response.ok) {
      showStatus(`${t('statusStarted')}: ${payload.prompts.length} prompt(s)\n${t('statusBatch')}: ${payload.batchId}`);
    } else {
      showStatus(response.error || t('statusStartFail'));
    }
  }

  async function sendControlMessage(type) {
    const response = await sendMessageToActiveTab(type, {});
    showStatus(response.ok ? t('statusCommandSent') : response.error || t('statusCommandFailed'));
  }

  async function refreshActiveTab() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (!tab || !tab.id) {
      showStatus(t('statusNoTab'));
      return;
    }

    if (!/^https:\/\/labs\.google\//.test(tab.url || '')) {
      showStatus(t('statusNotFlow'));
      return;
    }

    chrome.tabs.reload(tab.id, { bypassCache: false }, () => {
      const error = chrome.runtime.lastError;
      if (error) {
        showStatus(error.message);
        return;
      }

      showStatus(state.language === 'zh-CN' ? '已刷新当前页面。' : 'Current page refreshed.');
    });
  }

  async function sendMessageToActiveTab(type, payload) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (!tab || !tab.id) {
      return { ok: false, error: t('statusNoTab') };
    }

    if (!/^https:\/\/labs\.google\//.test(tab.url || '')) {
      return { ok: false, error: t('statusNotFlow') };
    }

    try {
      return await chrome.tabs.sendMessage(tab.id, { type, payload });
    } catch (error) {
      return {
        ok: false,
        error: t('statusConnectFail')
      };
    }
  }

  async function saveSettings() {
    await chrome.storage.local.set({
      flowAutoPopupSettings: {
        language: state.language,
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
      applyLanguage();
      return;
    }

    if (settings.language) {
      state.language = settings.language;
      elements.languageSelect.value = settings.language;
    }

    for (const [key, value] of Object.entries(settings)) {
      if (elements[key] && value !== undefined) {
        elements[key].value = value;
      }
    }

    applyLanguage();
  }

  async function refreshStoredStatus() {
    const result = await chrome.storage.local.get('flowAutoStatus');
    const status = result.flowAutoStatus;
    if (status && status.message) {
      showStatus(status.message);
    } else {
      showStatus(t('statusReady'));
    }
  }

  function toggleSettings() {
    elements.settingsPanel.classList.toggle('hidden');
  }

  function applyLanguage() {
    const dict = translations[state.language] || translations['zh-CN'];
    for (const node of document.querySelectorAll('[data-i18n]')) {
      const key = node.getAttribute('data-i18n');
      if (dict[key]) {
        node.textContent = dict[key];
      }
    }
  }

  function t(key) {
    const dict = translations[state.language] || translations['zh-CN'];
    return dict[key] || key;
  }

  function showStatus(message) {
    elements.status.textContent = message;
  }
})();
