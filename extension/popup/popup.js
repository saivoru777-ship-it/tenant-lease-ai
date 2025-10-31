// Popup controller for Tenant Lease AI extension

let selectedFile = null;

// DOM elements
const uploadSection = document.getElementById('upload-section');
const processingSection = document.getElementById('processing-section');
const resultsSection = document.getElementById('results-section');
const uploadArea = document.getElementById('upload-area');
const fileInput = document.getElementById('file-input');
const uploadButton = document.getElementById('upload-button');
const viewButton = document.getElementById('view-button');
const newLeaseButton = document.getElementById('new-lease-button');
const processingStatus = document.getElementById('processing-status');
const clauseCount = document.getElementById('clause-count');
const flagCount = document.getElementById('flag-count');

// Check for existing analysis on load
chrome.storage.local.get(['currentAnalysis'], (result) => {
  if (result.currentAnalysis) {
    showResults(result.currentAnalysis);
  }
});

// Listen for status updates from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'updateStatus') {
    if (processingStatus) {
      processingStatus.textContent = request.status;
    }
  }
});

// Upload area click
uploadArea.addEventListener('click', () => {
  fileInput.click();
});

// Drag and drop
uploadArea.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadArea.style.borderColor = '#764ba2';
  uploadArea.style.background = '#f8f9ff';
});

uploadArea.addEventListener('dragleave', () => {
  uploadArea.style.borderColor = '#667eea';
  uploadArea.style.background = 'transparent';
});

uploadArea.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadArea.style.borderColor = '#667eea';
  uploadArea.style.background = 'transparent';

  const files = e.dataTransfer.files;
  if (files.length > 0 && files[0].type === 'application/pdf') {
    selectedFile = files[0];
    document.querySelector('.upload-text').textContent = files[0].name;
    console.log('File selected via drag-drop:', selectedFile.name);
  }
});

// File input change - FIX: Actually update selectedFile
fileInput.addEventListener('change', (e) => {
  if (e.target.files.length > 0) {
    selectedFile = e.target.files[0];
    document.querySelector('.upload-text').textContent = selectedFile.name;
    console.log('File selected via browse:', selectedFile.name);
  }
});

// Upload button click
uploadButton.addEventListener('click', async () => {
  if (!selectedFile) {
    alert('Please select a PDF file first!');
    return;
  }

  console.log('Starting analysis for:', selectedFile.name);

  // Check if API key is configured (using Promise wrapper for better async flow)
  const result = await new Promise((resolve) => {
    chrome.storage.local.get(['apiKey'], resolve);
  });

  if (!result.apiKey) {
    alert('Please configure your OpenAI API key in Settings first!');
    chrome.runtime.openOptionsPage();
    return;
  }

  console.log('API key found, starting lease processing...');
  await processLease();
});

async function processLease() {
  // Show processing view
  uploadSection.classList.add('hidden');
  processingSection.classList.remove('hidden');

  try {
    // Read file as ArrayBuffer
    const arrayBuffer = await selectedFile.arrayBuffer();
    const currentFileName = selectedFile.name; // Capture filename

    console.log('Processing file:', currentFileName);
    console.log('File size:', arrayBuffer.byteLength, 'bytes');

    // Send to background script for processing
    console.log('Sending message to background script...');
    chrome.runtime.sendMessage({
      action: 'analyzeLease',
      data: {
        fileData: Array.from(new Uint8Array(arrayBuffer)),
        fileName: currentFileName
      }
    }, (response) => {
      console.log('Received response from background script:', response);

      // Check for runtime errors
      if (chrome.runtime.lastError) {
        console.error('Chrome runtime error:', chrome.runtime.lastError);
        showError('Extension error: ' + chrome.runtime.lastError.message);
        return;
      }

      if (!response) {
        console.error('No response received from background script');
        showError('No response from analysis service. Please check console.');
        return;
      }

      if (response.success) {
        console.log('Analysis complete for:', response.analysis.fileName);
        showResults(response.analysis);

        // IMPORTANT: Reset selectedFile after successful analysis
        selectedFile = null;
        fileInput.value = ''; // Clear file input
      } else {
        console.error('Analysis failed:', response.error);
        showError(response.error);
      }
    });

    // Status will be updated in real-time by background script
    // Don't simulate progress - let background script control it
  } catch (error) {
    console.error('Error processing file:', error);
    showError('Failed to process PDF. Please try again.');
  }
}

// View full analysis button
viewButton.addEventListener('click', async () => {
  try {
    // Get current window
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // Open side panel for current window
    await chrome.sidePanel.open({ windowId: tab.windowId });

    // Close popup
    window.close();
  } catch (error) {
    console.error('Error opening side panel:', error);

    // Fallback: open in new tab
    chrome.tabs.create({ url: 'sidepanel/sidepanel.html' });
    window.close();
  }
});

// New lease button - FIX: Properly reset state
newLeaseButton.addEventListener('click', () => {
  console.log('Resetting for new lease upload');

  // Clear all state
  selectedFile = null;
  fileInput.value = ''; // Clear file input

  // Reset UI text
  document.querySelector('.upload-text').textContent = 'Drop your lease PDF here';

  // Switch views
  resultsSection.classList.add('hidden');
  uploadSection.classList.remove('hidden');
});

// Settings link
document.getElementById('settings-link').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

// View history button - opens side panel to show all leases
document.getElementById('view-history-button').addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await chrome.sidePanel.open({ windowId: tab.windowId });
    window.close();
  } catch (error) {
    console.error('Error opening side panel:', error);
    chrome.tabs.create({ url: 'sidepanel/sidepanel.html' });
    window.close();
  }
});

// Helper functions
function updateProgress() {
  const steps = [
    'Extracting text from PDF...',
    'Detecting jurisdiction...',
    'Loading tenant laws...',
    'Analyzing clauses...',
    'Detecting red flags...',
    'Generating summary...'
  ];

  let currentStep = 0;
  const interval = setInterval(() => {
    if (currentStep < steps.length) {
      processingStatus.textContent = steps[currentStep];
      currentStep++;
    } else {
      clearInterval(interval);
    }
  }, 1500);
}

function showResults(analysis) {
  processingSection.classList.add('hidden');
  resultsSection.classList.remove('hidden');

  clauseCount.textContent = analysis.clauseCount || 0;
  flagCount.textContent = analysis.flagCount || 0;

  // Store current analysis
  chrome.storage.local.set({ currentAnalysis: analysis });

  // Also add to lease history for comparison feature (with deduplication)
  chrome.storage.local.get(['leaseHistory'], (result) => {
    let history = result.leaseHistory || [];

    // Remove existing entries with same fileName to avoid duplicates
    history = history.filter(lease => lease.fileName !== analysis.fileName);

    // Add new lease to history with COMPLETE analysis data
    history.unshift({
      id: Date.now().toString(),
      fileName: analysis.fileName,
      uploadDate: analysis.uploadDate,
      jurisdiction: analysis.jurisdiction,
      summary: analysis.summary,
      facts: analysis.facts,
      clauses: analysis.clauses,  // IMPORTANT: Store clauses for viewing
      flags: analysis.flags,        // IMPORTANT: Store flags for viewing
      clauseCount: analysis.clauseCount,
      flagCount: analysis.flagCount
    });

    // Keep only last 10 unique leases
    const trimmedHistory = history.slice(0, 10);

    chrome.storage.local.set({ leaseHistory: trimmedHistory });
    console.log('Added to lease history (deduplicated). Total leases:', trimmedHistory.length);
  });
}

function showError(message) {
  processingSection.classList.add('hidden');
  uploadSection.classList.remove('hidden');
  alert(message);

  // Reset state on error
  selectedFile = null;
  fileInput.value = '';
}
