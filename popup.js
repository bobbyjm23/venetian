// Popup script for extension settings

document.addEventListener('DOMContentLoaded', async () => {
  // Load current settings
  await loadSettings();
  
  // Set up event listeners
  document.getElementById('enabledToggle').addEventListener('change', handleToggleChange);
  document.getElementById('saveApiKey').addEventListener('click', handleSaveApiKey);
  
  // Allow Enter key to save API key
  document.getElementById('apiKey').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      handleSaveApiKey();
    }
  });
  
  // Set up feature toggle listeners
  const featureToggles = document.querySelectorAll('[data-feature]');
  featureToggles.forEach(toggle => {
    toggle.addEventListener('change', handleFeatureToggle);
  });
  
  // Set up AI feature mode toggle
  const aiFeatureModeToggle = document.getElementById('aiFeatureMode');
  if (aiFeatureModeToggle) {
    aiFeatureModeToggle.addEventListener('change', handleAIFeatureModeToggle);
  }
  
  // Set up text reader settings
  const textHighlightToggle = document.getElementById('featureTextHighlight');
  textHighlightToggle.addEventListener('change', (e) => {
    const settingsDiv = document.getElementById('textReaderSettings');
    settingsDiv.style.display = e.target.checked ? 'block' : 'none';
  });
  
  // Show settings if feature is already enabled
  if (textHighlightToggle && textHighlightToggle.checked) {
    const settingsDiv = document.getElementById('textReaderSettings');
    if (settingsDiv) {
      settingsDiv.style.display = 'block';
    }
  }
  
  // Reader speed slider (in settings section) - wait for DOM
  setTimeout(() => {
    const readerSpeed = document.getElementById('readerSpeed');
    const readerSpeedValue = document.getElementById('readerSpeedValue');
    if (readerSpeed && readerSpeedValue) {
      readerSpeed.addEventListener('input', (e) => {
        const value = e.target.value;
        readerSpeedValue.textContent = value;
        updateReaderSpeed(parseInt(value));
      });
    }
    
    // Reader font size slider (in settings section)
    const readerFontSize = document.getElementById('readerFontSize');
    const readerFontSizeValue = document.getElementById('readerFontSizeValue');
    if (readerFontSize && readerFontSizeValue) {
      readerFontSize.addEventListener('input', (e) => {
        const value = e.target.value;
        readerFontSizeValue.textContent = value;
        updateReaderFontSize(parseInt(value));
      });
    }
  }, 100);
  
  // Set up active reader controls
  setupActiveReaderControls();
  
  // Check reader status on load
  checkReaderStatus();
  
  // Listen for reader status updates
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'readerStatusChanged') {
      updateActiveReaderControls(request);
    }
    return true;
  });
});

// Setup active reader controls (when reader is running)
function setupActiveReaderControls() {
  const pauseBtn = document.getElementById('popupReaderPause');
  const stopBtn = document.getElementById('popupReaderStop');
  const speedSlider = document.getElementById('popupReaderSpeed');
  const fontSizeSlider = document.getElementById('popupReaderFontSize');
  
  if (pauseBtn) {
    pauseBtn.addEventListener('click', async () => {
      await sendReaderControl(readerIsPaused ? 'resume' : 'pause');
    });
  }
  
  if (stopBtn) {
    stopBtn.addEventListener('click', async () => {
      await sendReaderControl('stop');
    });
  }
  
  if (speedSlider) {
    speedSlider.addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      document.getElementById('popupReaderSpeedValue').textContent = value;
      updateReaderSpeed(value);
    });
  }
  
  if (fontSizeSlider) {
    fontSizeSlider.addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      document.getElementById('popupReaderFontSizeValue').textContent = value;
      updateReaderFontSize(value);
    });
  }
}

// Send control command to content script
async function sendReaderControl(command) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      chrome.tabs.sendMessage(tab.id, {
        action: 'readerControl',
        command: command
      });
    }
  } catch (error) {
    console.error('Error sending reader control:', error);
  }
}

// Update reader speed
async function updateReaderSpeed(speed) {
  const settings = await chrome.storage.local.get(['readerSettings']);
  const readerSettings = settings.readerSettings || { speed: 200, fontSize: 48 };
  readerSettings.speed = speed;
  
  await chrome.storage.local.set({ readerSettings });
  
  // Update both slider displays
  const readerSpeedValue = document.getElementById('readerSpeedValue');
  const popupReaderSpeedValue = document.getElementById('popupReaderSpeedValue');
  if (readerSpeedValue) readerSpeedValue.textContent = speed;
  if (popupReaderSpeedValue) popupReaderSpeedValue.textContent = speed;
  
  // Update slider values
  const readerSpeed = document.getElementById('readerSpeed');
  const popupReaderSpeed = document.getElementById('popupReaderSpeed');
  if (readerSpeed) readerSpeed.value = speed;
  if (popupReaderSpeed) popupReaderSpeed.value = speed;
  
  // Notify content script
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    chrome.tabs.sendMessage(tab.id, {
      action: 'readerSettingsChanged',
      settings: readerSettings
    }).catch(() => {});
  }
}

// Update reader font size
async function updateReaderFontSize(fontSize) {
  const settings = await chrome.storage.local.get(['readerSettings']);
  const readerSettings = settings.readerSettings || { speed: 200, fontSize: 48 };
  readerSettings.fontSize = fontSize;
  
  await chrome.storage.local.set({ readerSettings });
  
  // Update both slider displays
  const readerFontSizeValue = document.getElementById('readerFontSizeValue');
  const popupReaderFontSizeValue = document.getElementById('popupReaderFontSizeValue');
  if (readerFontSizeValue) readerFontSizeValue.textContent = fontSize;
  if (popupReaderFontSizeValue) popupReaderFontSizeValue.textContent = fontSize;
  
  // Update slider values
  const readerFontSize = document.getElementById('readerFontSize');
  const popupReaderFontSize = document.getElementById('popupReaderFontSize');
  if (readerFontSize) readerFontSize.value = fontSize;
  if (popupReaderFontSize) popupReaderFontSize.value = fontSize;
  
  // Notify content script
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    chrome.tabs.sendMessage(tab.id, {
      action: 'readerSettingsChanged',
      settings: readerSettings
    }).catch(() => {});
  }
}

// Check reader status from content script
async function checkReaderStatus() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      chrome.tabs.sendMessage(tab.id, {
        action: 'getReaderStatus'
      }, (response) => {
        if (response && response.isActive) {
          updateActiveReaderControls(response);
        }
      });
    }
  } catch (error) {
    // Content script might not be loaded, ignore
  }
}

// Reader state
let readerIsActive = false;
let readerIsPaused = false;

// Update active reader controls UI
function updateActiveReaderControls(status) {
  const section = document.getElementById('readerActiveSection');
  const progressSpan = document.getElementById('popupReaderProgress');
  const pauseBtn = document.getElementById('popupReaderPause');
  const speedSlider = document.getElementById('popupReaderSpeed');
  const fontSizeSlider = document.getElementById('popupReaderFontSize');
  const speedValue = document.getElementById('popupReaderSpeedValue');
  const fontSizeValue = document.getElementById('popupReaderFontSizeValue');
  
  readerIsActive = status.isActive;
  readerIsPaused = status.isPaused || false;
  
  if (status.isActive) {
    section.style.display = 'block';
    if (progressSpan && status.totalWords > 0) {
      progressSpan.textContent = `${status.currentWord || 0} / ${status.totalWords} words`;
    }
    if (pauseBtn) {
      pauseBtn.textContent = readerIsPaused ? 'Resume' : 'Pause';
    }
    
    // Sync sliders with current settings
    if (speedSlider && status.speed) {
      speedSlider.value = status.speed;
      if (speedValue) speedValue.textContent = status.speed;
    }
    if (fontSizeSlider && status.fontSize) {
      fontSizeSlider.value = status.fontSize;
      if (fontSizeValue) fontSizeValue.textContent = status.fontSize;
    }
  } else {
    section.style.display = 'none';
  }
}

// Default feature settings
const defaultFeatures = {
  semanticHTML: true,
  aria: true,
  headings: true,
  altText: true,
  formLabels: true,
  landmarks: true,
  keyboardNav: true,
  textHighlight: false,
  highContrast: false
};

const defaultReaderSettings = {
  speed: 200, // words per minute
  fontSize: 48 // pixels
};

// Load current settings from storage
async function loadSettings() {
  try {
    const settings = await chrome.storage.local.get([
      'enabled', 
      'apiKey', 
      'features', 
      'readerSettings',
      'aiFeatureMode'
    ]);
    
    // Set toggle state
    const toggle = document.getElementById('enabledToggle');
    toggle.checked = settings.enabled !== false; // Default to enabled
    
    // Set API key (masked)
    const apiKeyInput = document.getElementById('apiKey');
    if (settings.apiKey) {
      // Show masked version
      const masked = maskApiKey(settings.apiKey);
      apiKeyInput.value = masked;
      apiKeyInput.setAttribute('data-has-key', 'true');
    } else {
      apiKeyInput.value = '';
      apiKeyInput.setAttribute('data-has-key', 'false');
    }
    
    // Load feature toggles
    const features = settings.features || defaultFeatures;
    Object.keys(features).forEach(featureKey => {
      const toggle = document.querySelector(`[data-feature="${featureKey}"]`);
      if (toggle) {
        toggle.checked = features[featureKey] !== false;
      }
    });
    
    // Load reader settings
    const readerSettings = settings.readerSettings || defaultReaderSettings;
    
    // Set sliders in settings section
    const readerSpeed = document.getElementById('readerSpeed');
    const readerSpeedValue = document.getElementById('readerSpeedValue');
    if (readerSpeed) readerSpeed.value = readerSettings.speed;
    if (readerSpeedValue) readerSpeedValue.textContent = readerSettings.speed;
    
    const readerFontSize = document.getElementById('readerFontSize');
    const readerFontSizeValue = document.getElementById('readerFontSizeValue');
    if (readerFontSize) readerFontSize.value = readerSettings.fontSize;
    if (readerFontSizeValue) readerFontSizeValue.textContent = readerSettings.fontSize;
    
    // Also set active reader controls if they exist
    const popupSpeed = document.getElementById('popupReaderSpeed');
    const popupFontSize = document.getElementById('popupReaderFontSize');
    const popupSpeedValue = document.getElementById('popupReaderSpeedValue');
    const popupFontSizeValue = document.getElementById('popupReaderFontSizeValue');
    if (popupSpeed) popupSpeed.value = readerSettings.speed;
    if (popupSpeedValue) popupSpeedValue.textContent = readerSettings.speed;
    if (popupFontSize) popupFontSize.value = readerSettings.fontSize;
    if (popupFontSizeValue) popupFontSizeValue.textContent = readerSettings.fontSize;
    
    // Show/hide reader settings based on toggle (will be handled by event listener in DOMContentLoaded)
    const settingsDiv = document.getElementById('textReaderSettings');
    const textHighlightToggleEl = document.getElementById('featureTextHighlight');
    if (textHighlightToggleEl && settingsDiv) {
      settingsDiv.style.display = textHighlightToggleEl.checked ? 'block' : 'none';
    }
    
    // Load AI feature mode state
    const aiFeatureMode = settings.aiFeatureMode || false;
    const aiFeatureModeToggle = document.getElementById('aiFeatureMode');
    const aiConfigSection = document.getElementById('aiConfigurationSection');
    const aiFeaturesSection = document.getElementById('aiFeaturesSection');
    if (aiFeatureModeToggle) {
      aiFeatureModeToggle.checked = aiFeatureMode;
      if (aiFeatureMode) {
        if (aiConfigSection) aiConfigSection.style.display = 'block';
        if (aiFeaturesSection) aiFeaturesSection.style.display = 'block';
      } else {
        if (aiConfigSection) aiConfigSection.style.display = 'none';
        if (aiFeaturesSection) aiFeaturesSection.style.display = 'none';
      }
    }
    
    updateStatusMessage();
  } catch (error) {
    console.error('Error loading settings:', error);
    showStatusMessage('Error loading settings', 'error');
  }
}

// Handle AI feature mode toggle
async function handleAIFeatureModeToggle(event) {
  const enabled = event.target.checked;
  const aiConfigSection = document.getElementById('aiConfigurationSection');
  const aiFeaturesSection = document.getElementById('aiFeaturesSection');
  
  if (enabled) {
    aiConfigSection.style.display = 'block';
    aiFeaturesSection.style.display = 'block';
  } else {
    aiConfigSection.style.display = 'none';
    aiFeaturesSection.style.display = 'none';
  }
  
  // Save AI mode state
  await chrome.storage.local.set({ aiFeatureMode: enabled });
}

// Handle feature toggle change
async function handleFeatureToggle(event) {
  const feature = event.target.getAttribute('data-feature');
  const enabled = event.target.checked;
  
  // Skip if it's the AI mode toggle (handled separately)
  if (feature === 'aiMode') {
    return;
  }
  
  try {
    const current = await chrome.storage.local.get(['features']);
    const features = current.features || { ...defaultFeatures };
    features[feature] = enabled;
    
    await chrome.storage.local.set({ features });
    
    // Notify content script of feature change
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      chrome.tabs.sendMessage(tab.id, {
        action: 'featureChanged',
        feature: feature,
        enabled: enabled
      }).catch(() => {
        // Tab might not have content script loaded
      });
    }
  } catch (error) {
    console.error('Error saving feature toggle:', error);
    event.target.checked = !enabled; // Revert
  }
}

// Save reader settings
async function saveReaderSettings() {
  try {
    const speed = parseInt(document.getElementById('readerSpeed').value);
    const fontSize = parseInt(document.getElementById('readerFontSize').value);
    
    await chrome.storage.local.set({
      readerSettings: { speed, fontSize }
    });
    
    // Notify content script
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      chrome.tabs.sendMessage(tab.id, {
        action: 'readerSettingsChanged',
        settings: { speed, fontSize }
      }).catch(() => {});
    }
  } catch (error) {
    console.error('Error saving reader settings:', error);
  }
}

// Handle toggle change
async function handleToggleChange(event) {
  const enabled = event.target.checked;
  
  try {
    await chrome.storage.local.set({ enabled });
    updateStatusMessage();
    
    // Notify current tab to reload
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      chrome.tabs.reload(tab.id);
    }
  } catch (error) {
    console.error('Error saving toggle state:', error);
    showStatusMessage('Error saving settings', 'error');
    // Revert toggle
    event.target.checked = !enabled;
  }
}

// Handle API key save
async function handleSaveApiKey() {
  const apiKeyInput = document.getElementById('apiKey');
  const apiKey = apiKeyInput.value.trim();
  
  // Check if user is just viewing masked key
  if (apiKeyInput.getAttribute('data-has-key') === 'true' && apiKey.startsWith('sk-') && apiKey.length < 20) {
    // User hasn't changed the masked key, don't save
    showStatusMessage('Please enter a new API key or leave unchanged', 'warning');
    return;
  }
  
  // Allow clearing the API key
  if (!apiKey) {
    await chrome.storage.local.set({ apiKey: '' });
    apiKeyInput.setAttribute('data-has-key', 'false');
    showStatusMessage('API key cleared', 'success');
    updateStatusMessage();
    return;
  }
  
  if (!apiKey.startsWith('sk-')) {
    showStatusMessage('Invalid API key format. Should start with "sk-"', 'error');
    return;
  }
  
  try {
    // Test API key by making a simple request (optional - could skip for better UX)
    // For now, just save it
    await chrome.storage.local.set({ apiKey });
    apiKeyInput.setAttribute('data-has-key', 'true');
    showStatusMessage('API key saved successfully', 'success');
    
    // Clear input and show masked version
    setTimeout(() => {
      const masked = maskApiKey(apiKey);
      apiKeyInput.value = masked;
    }, 1000);
  } catch (error) {
    console.error('Error saving API key:', error);
    showStatusMessage('Error saving API key', 'error');
  }
}

// Mask API key for display
function maskApiKey(apiKey) {
  if (!apiKey || apiKey.length < 8) return apiKey;
  return apiKey.substring(0, 7) + '...' + apiKey.substring(apiKey.length - 4);
}

// Update status message based on current settings
async function updateStatusMessage() {
  const settings = await chrome.storage.local.get(['enabled', 'apiKey', 'aiFeatureMode']);
  const statusDiv = document.getElementById('statusMessage');
  
  if (settings.enabled === false) {
    showStatusMessage('Extension is currently disabled', 'info');
    return;
  }
  
  // Only check API key if AI feature mode is enabled
  if (settings.aiFeatureMode && !settings.apiKey) {
    showStatusMessage('⚠️ AI Feature Mode enabled but API key not configured.', 'warning');
    return;
  }
  
  if (settings.aiFeatureMode && settings.apiKey) {
    showStatusMessage('✓ Extension active with AI features enabled', 'success');
  } else {
    showStatusMessage('✓ Extension active (Visual features only)', 'success');
  }
}

// Show status message
function showStatusMessage(message, type = 'info') {
  const statusDiv = document.getElementById('statusMessage');
  statusDiv.textContent = message;
  statusDiv.className = `status-message ${type}`;
  
  // Auto-hide success messages after 3 seconds
  if (type === 'success') {
    setTimeout(() => {
      if (statusDiv.textContent === message) {
        statusDiv.textContent = '';
        statusDiv.className = 'status-message';
      }
    }, 3000);
  }
}

