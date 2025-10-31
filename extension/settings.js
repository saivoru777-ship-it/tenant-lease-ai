// Settings page controller

// Load existing settings on open
chrome.storage.local.get(['apiKey', 'selectedState', 'privacyMode'], (result) => {
  if (result.apiKey) {
    document.getElementById('api-key').value = result.apiKey;
  }

  if (result.selectedState) {
    document.getElementById('default-state').value = result.selectedState;
  }

  if (result.privacyMode !== undefined) {
    document.getElementById('privacy-mode').checked = result.privacyMode;
  }
});

// Save settings
document.getElementById('save-button').addEventListener('click', () => {
  const apiKey = document.getElementById('api-key').value.trim();
  const selectedState = document.getElementById('default-state').value;
  const privacyMode = document.getElementById('privacy-mode').checked;

  if (!apiKey) {
    alert('Please enter your OpenAI API key');
    return;
  }

  if (!apiKey.startsWith('sk-')) {
    alert('Invalid API key format. OpenAI keys start with "sk-"');
    return;
  }

  // Save to Chrome storage (local only)
  chrome.storage.local.set({
    apiKey,
    selectedState,
    privacyMode
  }, () => {
    // Show success message
    const successMsg = document.getElementById('success-message');
    successMsg.style.display = 'block';

    setTimeout(() => {
      successMsg.style.display = 'none';
    }, 3000);
  });
});
