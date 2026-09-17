// Side panel controller

let currentAnalysis = null;
let allLeases = [];

// Load analysis on open
chrome.storage.local.get(['currentAnalysis', 'leaseHistory'], (result) => {
  if (result.currentAnalysis) {
    currentAnalysis = result.currentAnalysis;
    renderAnalysis();
  } else {
    showError('No analysis found. Please upload a lease first.');
  }

  // Populate lease selector
  if (result.leaseHistory && result.leaseHistory.length > 0) {
    allLeases = result.leaseHistory;
    populateLeaseSelector();
  }
});

// Tab switching
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const tabName = tab.dataset.tab;
    switchTab(tabName);
  });
});

function switchTab(tabName) {
  // Update tab buttons
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

  // Update tab content
  document.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
  document.getElementById(`${tabName}-tab`).classList.add('active');

  // Load lease history when Compare tab is opened
  if (tabName === 'compare') {
    loadLeaseHistory();
  }
}

// Close panel
document.getElementById('close-panel').addEventListener('click', () => {
  window.close();
});

// Populate lease selector dropdown
function populateLeaseSelector() {
  const selector = document.getElementById('lease-selector');
  if (!selector) return;

  // Clear existing options
  selector.innerHTML = '<option value="">Select a lease...</option>';

  // Add each lease as an option
  allLeases.forEach((lease, index) => {
    const option = document.createElement('option');
    option.value = index;
    option.textContent = `${lease.fileName} (${new Date(lease.uploadDate).toLocaleDateString()})`;

    // Mark current lease as selected
    if (currentAnalysis && lease.fileName === currentAnalysis.fileName) {
      option.selected = true;
    }

    selector.appendChild(option);
  });

  console.log('Populated lease selector with', allLeases.length, 'leases');
}

// Handle lease selection change
function setupLeaseSelectorHandler() {
  const selector = document.getElementById('lease-selector');
  if (selector) {
    selector.addEventListener('change', (e) => {
      const selectedIndex = e.target.value;

      if (selectedIndex === '') return;

      const selectedLease = allLeases[parseInt(selectedIndex)];

      console.log('Lease selector changed to index:', selectedIndex);
      console.log('Selected lease:', selectedLease.fileName);
      console.log('Full lease data:', selectedLease);

      // Update currentAnalysis directly from the allLeases array
      currentAnalysis = selectedLease;

      // Force a complete re-render
      console.log('Calling renderAnalysis with new data...');
      renderAnalysis();

      // Also update currentAnalysis in storage for persistence
      chrome.storage.local.set({ currentAnalysis: selectedLease });
    });
  }
}

// Set up handler when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupLeaseSelectorHandler);
} else {
  setupLeaseSelectorHandler();
}

// Render analysis
function renderAnalysis() {
  if (!currentAnalysis) {
    console.error('renderAnalysis called but currentAnalysis is null!');
    return;
  }

  console.log('=== RENDERING ANALYSIS ===');
  console.log('Current analysis data:', currentAnalysis);
  console.log('Facts:', currentAnalysis.facts);
  console.log('Jurisdiction:', currentAnalysis.jurisdiction);

  // Update current lease name display
  const leaseNameElem = document.getElementById('current-lease-name');
  if (leaseNameElem) {
    leaseNameElem.textContent = currentAnalysis.fileName || '--';
    console.log('Updated lease name to:', currentAnalysis.fileName);
  }

  // Populate summary tab - FORCE UPDATE with innerHTML to ensure refresh
  const leaseTermElem = document.getElementById('lease-term');
  if (leaseTermElem) {
    const termText = `${currentAnalysis.facts?.lease_start_date || '--'} to ${currentAnalysis.facts?.lease_end_date || '--'}`;
    leaseTermElem.innerHTML = termText;
    console.log('Updated lease term to:', termText);
  }

  const rentElem = document.getElementById('rent-amount');
  if (rentElem) {
    const rentText = currentAnalysis.facts?.rent_amount || '--';
    rentElem.innerHTML = rentText;
    console.log('Updated rent to:', rentText);
  }

  const depositElem = document.getElementById('deposit-amount');
  if (depositElem) {
    const depositText = currentAnalysis.facts?.security_deposit || '--';
    depositElem.innerHTML = depositText;
    console.log('Updated deposit to:', depositText);
  }

  const lateFeeElem = document.getElementById('late-fee');
  if (lateFeeElem) {
    const lateFeeText = currentAnalysis.facts?.late_fee || 'Not specified';
    lateFeeElem.innerHTML = lateFeeText;
    console.log('Updated late fee to:', lateFeeText);
  }

  const locationElem = document.getElementById('location');
  if (locationElem) {
    // Show state name, not just code
    const stateCode = currentAnalysis.jurisdiction?.state;
    const stateNames = {
      'IN': 'Indiana', 'CA': 'California', 'NY': 'New York', 'TX': 'Texas',
      'FL': 'Florida', 'IL': 'Illinois', 'MA': 'Massachusetts', 'WA': 'Washington',
      'PA': 'Pennsylvania', 'CO': 'Colorado'
    };
    const locationText = stateNames[stateCode] || stateCode || 'Unknown';
    locationElem.innerHTML = locationText;
    console.log('Updated location to:', locationText);
  }

  const jurisdictionElem = document.getElementById('jurisdiction');
  if (jurisdictionElem) {
    const stateCode = currentAnalysis.jurisdiction?.state;
    const stateNames = {
      'IN': 'Indiana', 'CA': 'California', 'NY': 'New York', 'TX': 'Texas',
      'FL': 'Florida', 'IL': 'Illinois', 'MA': 'Massachusetts', 'WA': 'Washington',
      'PA': 'Pennsylvania', 'CO': 'Colorado'
    };
    const stateName = stateNames[stateCode] || stateCode || 'Unknown';

    // Show whether statutory context was actually applied. Previously a failed
    // statute load returned an empty array and the UI still read
    // "<State> Tenant Law", so "we could not load the law" looked exactly like
    // "the law raised no issues".
    const statutes = currentAnalysis.statutes;
    let jurisdictionText = `${stateName} Tenant Law`;
    let statusNote = '';

    if (statutes && statutes.loaded) {
      jurisdictionText = `${stateName} Tenant Law (${statutes.sectionCount} sections applied)`;
    } else if (statutes) {
      const reasons = {
        jurisdiction_not_detected:
          'Could not determine the state from this lease — no state law was applied.',
        state_not_covered:
          `No statute pack for ${stateName} yet — no state law was applied.`,
        load_failed:
          'State law failed to load — findings below are not checked against statute.'
      };
      statusNote = reasons[statutes.reason] || 'No state law was applied.';
      jurisdictionText = `${stateName} — no statutes applied`;
    }

    jurisdictionElem.innerHTML = jurisdictionText;

    const noteElem = document.getElementById('statute-warning');
    if (noteElem) {
      noteElem.textContent = statusNote;
      noteElem.style.display = statusNote ? 'block' : 'none';
    }

    console.log('Updated jurisdiction to:', jurisdictionText, statusNote || '');
  }

  const summaryElem = document.getElementById('summary-text');
  if (summaryElem) {
    const summaryText = currentAnalysis.summary || 'No summary available';
    summaryElem.innerHTML = summaryText;
    console.log('Updated summary to:', summaryText);
  }

  // Update property address if available
  const addressElem = document.getElementById('property-address');
  if (addressElem) {
    const addressText = currentAnalysis.facts?.property_address || 'Not specified';
    addressElem.innerHTML = addressText;
    console.log('Updated address to:', addressText);
  }

  // Render clauses
  const clausesList = document.getElementById('clauses-list');
  clausesList.innerHTML = '';
  (currentAnalysis.clauses || []).forEach(clause => {
    const card = document.createElement('div');
    card.className = 'clause-card';
    card.innerHTML = `
      <h4>${clause.label}</h4>
      <p>${clause.text}</p>
    `;
    clausesList.appendChild(card);
  });

  // Render flags
  const flagsList = document.getElementById('flags-list');
  const flagCount = currentAnalysis.flags?.length || 0;
  document.getElementById('flag-count-text').textContent = flagCount;

  flagsList.innerHTML = '';
  if (flagCount === 0) {
    flagsList.innerHTML = '<p style="color: #6c757d;">No issues detected. Your lease looks standard!</p>';
  } else {
    currentAnalysis.flags.forEach(flag => {
      const card = document.createElement('div');
      card.className = `flag-card ${flag.severity}`;
      card.innerHTML = `
        <span class="flag-badge ${flag.severity}">${flag.severity.replace('_', ' ').toUpperCase()}</span>
        <h4>${flag.title}</h4>
        <p>${flag.description}</p>
      `;
      flagsList.appendChild(card);
    });
  }

  // Populate shareable summary
  const shareableText = generateShareableText();
  document.getElementById('shareable-summary').value = shareableText;
}

// Q&A
document.getElementById('send-question').addEventListener('click', sendQuestion);
document.getElementById('question-input').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') sendQuestion();
});

function sendQuestion() {
  const input = document.getElementById('question-input');
  const question = input.value.trim();

  if (!question) return;

  // Add user message
  addMessage('user', question);
  input.value = '';

  // Send to background script
  chrome.runtime.sendMessage({
    action: 'askQuestion',
    data: { question, analysis: currentAnalysis }
  }, (response) => {
    if (response.success) {
      addMessage('assistant', response.answer);
    } else {
      addMessage('assistant', 'Sorry, I encountered an error. Please try again.');
    }
  });
}

function addMessage(type, text) {
  const messagesDiv = document.getElementById('chat-messages');
  const message = document.createElement('div');
  message.className = `message ${type}`;
  message.innerHTML = `
    <strong>${type === 'user' ? '👤 You:' : '🤖 Assistant:'}</strong>
    <p>${text}</p>
  `;
  messagesDiv.appendChild(message);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

// Export functions
document.getElementById('export-text').addEventListener('click', () => {
  const text = generateShareableText();
  downloadFile('lease-analysis.txt', text);
});

document.getElementById('export-json').addEventListener('click', () => {
  const json = JSON.stringify(currentAnalysis, null, 2);
  downloadFile('lease-analysis.json', json);
});

document.getElementById('copy-summary').addEventListener('click', () => {
  const text = generateShareableText();
  navigator.clipboard.writeText(text);
  alert('Summary copied to clipboard!');
});

function generateShareableText() {
  if (!currentAnalysis) return '';

  return `LEASE ANALYSIS SUMMARY
Generated: ${new Date().toLocaleDateString()}
Jurisdiction: ${currentAnalysis.jurisdiction?.state || 'Unknown'}

KEY INFORMATION:
- Lease Term: ${currentAnalysis.facts?.lease_start_date || '--'} to ${currentAnalysis.facts?.lease_end_date || '--'}
- Monthly Rent: ${currentAnalysis.facts?.rent_amount || '--'}
- Security Deposit: ${currentAnalysis.facts?.security_deposit || '--'}
- Late Fee: ${currentAnalysis.facts?.late_fee || 'Not specified'}

SUMMARY:
${currentAnalysis.summary || 'No summary available'}

RED FLAGS (${currentAnalysis.flags?.length || 0}):
${(currentAnalysis.flags || []).map((f, i) => `${i+1}. [${f.severity.toUpperCase()}] ${f.title}\n   ${f.description}`).join('\n\n')}

---
Generated by Tenant Lease AI Chrome Extension
This is educational guidance only, not legal advice.
`;
}

function downloadFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function showError(message) {
  document.querySelector('.container').innerHTML = `
    <div style="padding: 40px; text-align: center;">
      <h2 style="color: #dc3545; margin-bottom: 16px;">⚠️ Error</h2>
      <p style="color: #666;">${message}</p>
    </div>
  `;
}

// ===== LEASE COMPARISON FEATURE =====

let leaseHistory = [];

// Load lease history and populate dropdowns
function loadLeaseHistory() {
  chrome.storage.local.get(['leaseHistory'], (result) => {
    leaseHistory = result.leaseHistory || [];

    const leaseASelect = document.getElementById('lease-a-select');
    const leaseBSelect = document.getElementById('lease-b-select');

    // Clear existing options (except first placeholder)
    leaseASelect.innerHTML = '<option value="">Select a lease...</option>';
    leaseBSelect.innerHTML = '<option value="">Select a lease...</option>';

    // Populate with lease history
    leaseHistory.forEach((lease, index) => {
      const optionA = document.createElement('option');
      const optionB = document.createElement('option');

      optionA.value = index;
      optionB.value = index;

      const displayText = `${lease.fileName} (${new Date(lease.uploadDate).toLocaleDateString()})`;
      optionA.textContent = displayText;
      optionB.textContent = displayText;

      leaseASelect.appendChild(optionA);
      leaseBSelect.appendChild(optionB);
    });

    console.log('Loaded lease history:', leaseHistory.length, 'leases');
  });
}

// Compare button handler
document.getElementById('compare-button').addEventListener('click', () => {
  const leaseAIndex = document.getElementById('lease-a-select').value;
  const leaseBIndex = document.getElementById('lease-b-select').value;

  if (!leaseAIndex || !leaseBIndex) {
    alert('Please select both leases to compare.');
    return;
  }

  if (leaseAIndex === leaseBIndex) {
    alert('Please select two different leases.');
    return;
  }

  const leaseA = leaseHistory[parseInt(leaseAIndex)];
  const leaseB = leaseHistory[parseInt(leaseBIndex)];

  displayComparison(leaseA, leaseB);
});

// Display comprehensive comparison results
function displayComparison(leaseA, leaseB) {
  const resultsDiv = document.getElementById('comparison-results');
  resultsDiv.classList.remove('hidden');

  // Update lease names
  document.getElementById('lease-a-name').textContent = leaseA.fileName;
  document.getElementById('lease-b-name').textContent = leaseB.fileName;

  // Helper function to get state name
  const getStateName = (stateCode) => {
    const stateNames = {
      'IN': 'Indiana', 'CA': 'California', 'NY': 'New York', 'TX': 'Texas',
      'FL': 'Florida', 'IL': 'Illinois', 'MA': 'Massachusetts', 'WA': 'Washington',
      'PA': 'Pennsylvania', 'CO': 'Colorado'
    };
    return stateNames[stateCode] || stateCode || 'Unknown';
  };

  // Populate lease A details with color coding
  const leaseADetails = document.getElementById('lease-a-details');
  const rentA = parseFloat((leaseA.facts?.rent_amount || '0').replace(/[^0-9.]/g, ''));
  const rentB = parseFloat((leaseB.facts?.rent_amount || '0').replace(/[^0-9.]/g, ''));
  const depositA = parseFloat((leaseA.facts?.security_deposit || '0').replace(/[^0-9.]/g, ''));
  const depositB = parseFloat((leaseB.facts?.security_deposit || '0').replace(/[^0-9.]/g, ''));
  const flagsA = leaseA.flagCount || 0;
  const flagsB = leaseB.flagCount || 0;

  leaseADetails.innerHTML = `
    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">📅 LEASE TERM</p>
      <p style="font-weight: 600; margin-bottom: 8px;">${leaseA.facts?.lease_start_date || '--'} to ${leaseA.facts?.lease_end_date || '--'}</p>
    </div>

    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">💵 MONTHLY RENT</p>
      <p style="font-weight: 600; color: ${rentA < rentB ? '#34d399' : rentA > rentB ? '#f87171' : '#333'}; margin-bottom: 8px;">
        ${leaseA.facts?.rent_amount || '--'}
        ${rentA < rentB ? ' ✓ Lower' : rentA > rentB ? ' ↑ Higher' : ''}
      </p>
    </div>

    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">🔒 SECURITY DEPOSIT</p>
      <p style="font-weight: 600; color: ${depositA < depositB ? '#34d399' : depositA > depositB ? '#f87171' : '#333'}; margin-bottom: 8px;">
        ${leaseA.facts?.security_deposit || '--'}
        ${depositA < depositB ? ' ✓ Lower' : depositA > depositB ? ' ↑ Higher' : ''}
      </p>
    </div>

    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">⏱️ LATE FEE</p>
      <p style="font-weight: 600; margin-bottom: 8px;">${leaseA.facts?.late_fee || 'Not specified'}</p>
    </div>

    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">🏠 PROPERTY</p>
      <p style="font-weight: 600; margin-bottom: 8px;">${leaseA.facts?.property_address || 'Not specified'}</p>
    </div>

    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">⚖️ JURISDICTION</p>
      <p style="font-weight: 600; margin-bottom: 8px;">${getStateName(leaseA.jurisdiction?.state)}</p>
    </div>

    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">🚩 RED FLAGS</p>
      <p style="font-weight: 600; color: ${flagsA < flagsB ? '#34d399' : flagsA > flagsB ? '#f87171' : '#333'}; margin-bottom: 8px;">
        ${flagsA}
        ${flagsA < flagsB ? ' ✓ Fewer' : flagsA > flagsB ? ' ⚠️ More' : ''}
      </p>
    </div>

    <div>
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">📊 CLAUSES FOUND</p>
      <p style="font-weight: 600;">${leaseA.clauseCount || 0}</p>
    </div>
  `;

  // Populate lease B details with color coding
  leaseBDetails.innerHTML = `
    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">📅 LEASE TERM</p>
      <p style="font-weight: 600; margin-bottom: 8px;">${leaseB.facts?.lease_start_date || '--'} to ${leaseB.facts?.lease_end_date || '--'}</p>
    </div>

    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">💵 MONTHLY RENT</p>
      <p style="font-weight: 600; color: ${rentB < rentA ? '#34d399' : rentB > rentA ? '#f87171' : '#333'}; margin-bottom: 8px;">
        ${leaseB.facts?.rent_amount || '--'}
        ${rentB < rentA ? ' ✓ Lower' : rentB > rentA ? ' ↑ Higher' : ''}
      </p>
    </div>

    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">🔒 SECURITY DEPOSIT</p>
      <p style="font-weight: 600; color: ${depositB < depositA ? '#34d399' : depositB > depositA ? '#f87171' : '#333'}; margin-bottom: 8px;">
        ${leaseB.facts?.security_deposit || '--'}
        ${depositB < depositA ? ' ✓ Lower' : depositB > depositA ? ' ↑ Higher' : ''}
      </p>
    </div>

    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">⏱️ LATE FEE</p>
      <p style="font-weight: 600; margin-bottom: 8px;">${leaseB.facts?.late_fee || 'Not specified'}</p>
    </div>

    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">🏠 PROPERTY</p>
      <p style="font-weight: 600; margin-bottom: 8px;">${leaseB.facts?.property_address || 'Not specified'}</p>
    </div>

    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">⚖️ JURISDICTION</p>
      <p style="font-weight: 600; margin-bottom: 8px;">${getStateName(leaseB.jurisdiction?.state)}</p>
    </div>

    <div style="margin-bottom: 12px;">
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">🚩 RED FLAGS</p>
      <p style="font-weight: 600; color: ${flagsB < flagsA ? '#34d399' : flagsB > flagsA ? '#f87171' : '#333'}; margin-bottom: 8px;">
        ${flagsB}
        ${flagsB < flagsA ? ' ✓ Fewer' : flagsB > flagsA ? ' ⚠️ More' : ''}
      </p>
    </div>

    <div>
      <p style="font-size: 11px; color: #6c757d; margin-bottom: 4px;">📊 CLAUSES FOUND</p>
      <p style="font-weight: 600;">${leaseB.clauseCount || 0}</p>
    </div>
  `;

  // Generate comprehensive insights
  const insights = generateComparisonInsights(leaseA, leaseB);
  const insightsList = document.getElementById('comparison-insights-list');
  insightsList.innerHTML = insights.map(insight => `
    <div style="margin-bottom: 16px; padding: 12px; background: ${insight.type === 'better' ? '#d1fae5' : insight.type === 'worse' ? '#fee2e2' : '#f3f4f6'}; border-left: 4px solid ${insight.type === 'better' ? '#10b981' : insight.type === 'worse' ? '#ef4444' : '#6b7280'}; border-radius: 8px;">
      <strong style="color: #333; display: block; margin-bottom: 4px;">${insight.icon} ${insight.title}</strong>
      <p style="margin: 0; color: #555; font-size: 14px;">${insight.description}</p>
    </div>
  `).join('');

  // Scroll to results
  resultsDiv.scrollIntoView({ behavior: 'smooth' });
}

// Generate comprehensive comparison insights with icons and types
function generateComparisonInsights(leaseA, leaseB) {
  const insights = [];

  // Get state name helper
  const getStateName = (stateCode) => {
    const names = {
      'IN': 'Indiana', 'CA': 'California', 'NY': 'New York', 'TX': 'Texas',
      'FL': 'Florida', 'IL': 'Illinois', 'MA': 'Massachusetts', 'WA': 'Washington',
      'PA': 'Pennsylvania', 'CO': 'Colorado'
    };
    return names[stateCode] || stateCode;
  };

  // 1. Compare rent amounts
  const rentA = parseFloat((leaseA.facts?.rent_amount || '0').replace(/[^0-9.]/g, ''));
  const rentB = parseFloat((leaseB.facts?.rent_amount || '0').replace(/[^0-9.]/g, ''));

  if (rentA && rentB && rentA !== rentB) {
    const diff = Math.abs(rentA - rentB);
    const percent = ((diff / Math.min(rentA, rentB)) * 100).toFixed(1);
    const cheaper = rentA < rentB ? 'A' : 'B';
    const cheaperName = rentA < rentB ? leaseA.fileName : leaseB.fileName;

    insights.push({
      icon: '💵',
      title: 'Monthly Rent Difference',
      description: `Lease ${cheaper} (${cheaperName}) costs $${diff.toFixed(2)}/month less (${percent}% cheaper). This saves $${(diff * 12).toFixed(2)} per year.`,
      type: 'better'
    });
  }

  // 2. Compare deposits
  const depositA = parseFloat((leaseA.facts?.security_deposit || '0').replace(/[^0-9.]/g, ''));
  const depositB = parseFloat((leaseB.facts?.security_deposit || '0').replace(/[^0-9.]/g, ''));

  if (depositA && depositB && depositA !== depositB) {
    const diff = Math.abs(depositA - depositB);
    const lower = depositA < depositB ? 'A' : 'B';
    const lowerName = depositA < depositB ? leaseA.fileName : leaseB.fileName;

    insights.push({
      icon: '🔒',
      title: 'Security Deposit Difference',
      description: `Lease ${lower} (${lowerName}) requires $${diff.toFixed(2)} less upfront deposit. Lower upfront costs make moving easier.`,
      type: 'better'
    });
  }

  // 3. Compare total first month cost
  const totalA = rentA + depositA;
  const totalB = rentB + depositB;

  if (totalA && totalB && Math.abs(totalA - totalB) > 50) {
    const diff = Math.abs(totalA - totalB);
    const cheaper = totalA < totalB ? 'A' : 'B';

    insights.push({
      icon: '💰',
      title: 'Total Move-In Cost',
      description: `Lease ${cheaper} requires $${diff.toFixed(2)} less to move in (rent + deposit). First month total: Lease A = $${totalA.toFixed(2)}, Lease B = $${totalB.toFixed(2)}.`,
      type: 'neutral'
    });
  }

  // 4. Compare red flags (detailed)
  const flagsA = leaseA.flagCount || 0;
  const flagsB = leaseB.flagCount || 0;

  if (flagsA !== flagsB) {
    const safer = flagsA < flagsB ? 'A' : 'B';
    const saferName = flagsA < flagsB ? leaseA.fileName : leaseB.fileName;
    const diff = Math.abs(flagsA - flagsB);

    insights.push({
      icon: '🚩',
      title: 'Red Flag Comparison',
      description: `Lease ${safer} (${saferName}) has ${diff} fewer red flag${diff > 1 ? 's' : ''} detected (${flagsA} vs ${flagsB}). Fewer red flags generally means more tenant-friendly terms.`,
      type: flagsA < flagsB ? (safer === 'A' ? 'better' : 'worse') : (safer === 'B' ? 'better' : 'worse')
    });
  } else if (flagsA > 0) {
    insights.push({
      icon: '⚠️',
      title: 'Both Have Red Flags',
      description: `Both leases have ${flagsA} red flag${flagsA > 1 ? 's' : ''}. Review the Red Flags tab for each lease to compare specific issues.`,
      type: 'worse'
    });
  } else {
    insights.push({
      icon: '✅',
      title: 'No Red Flags Detected',
      description: 'Neither lease has red flags detected. Both appear to have standard, tenant-friendly terms.',
      type: 'better'
    });
  }

  // 5. Compare jurisdictions
  if (leaseA.jurisdiction?.state !== leaseB.jurisdiction?.state) {
    const stateA = getStateName(leaseA.jurisdiction?.state);
    const stateB = getStateName(leaseB.jurisdiction?.state);

    insights.push({
      icon: '⚖️',
      title: 'Different State Laws',
      description: `These properties are in different states (${stateA} vs ${stateB}). Tenant protection laws, eviction processes, security deposit limits, and rent control vary by state. Research both jurisdictions' tenant laws.`,
      type: 'neutral'
    });
  }

  // 6. Compare late fees
  if (leaseA.facts?.late_fee && leaseB.facts?.late_fee) {
    const lateFeeA = leaseA.facts.late_fee;
    const lateFeeB = leaseB.facts.late_fee;

    if (lateFeeA !== lateFeeB) {
      // Try to extract amounts
      const feeAmountA = parseFloat((lateFeeA.match(/\$?(\d+)/) || ['0', '0'])[1]);
      const feeAmountB = parseFloat((lateFeeB.match(/\$?(\d+)/) || ['0', '0'])[1]);

      if (feeAmountA && feeAmountB && feeAmountA !== feeAmountB) {
        const lower = feeAmountA < feeAmountB ? 'A' : 'B';

        insights.push({
          icon: '⏱️',
          title: 'Late Fee Policies Differ',
          description: `Lease ${lower} has a lower late fee. Lease A: ${lateFeeA}, Lease B: ${lateFeeB}. Consider payment flexibility when choosing.`,
          type: 'neutral'
        });
      }
    }
  }

  // 7. Compare lease term lengths
  const getMonthDiff = (start, end) => {
    if (!start || !end) return null;
    const s = new Date(start);
    const e = new Date(end);
    return (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth());
  };

  const termA = getMonthDiff(leaseA.facts?.lease_start_date, leaseA.facts?.lease_end_date);
  const termB = getMonthDiff(leaseB.facts?.lease_start_date, leaseB.facts?.lease_end_date);

  if (termA && termB && termA !== termB) {
    insights.push({
      icon: '📅',
      title: 'Different Lease Terms',
      description: `Lease A is ${termA} months, Lease B is ${termB} months. ${termA < termB ? 'Shorter' : 'Longer'} terms offer ${termA < termB ? 'more flexibility' : 'more stability'}.`,
      type: 'neutral'
    });
  }

  // 8. Overall recommendation
  const scoreA = (rentA < rentB ? 1 : 0) + (depositA < depositB ? 1 : 0) + (flagsA < flagsB ? 2 : 0);
  const scoreB = (rentB < rentA ? 1 : 0) + (depositB < depositA ? 1 : 0) + (flagsB < flagsA ? 2 : 0);

  if (scoreA > scoreB) {
    insights.push({
      icon: '🏆',
      title: 'Overall: Lease A Appears Better',
      description: `Based on rent, deposit, and red flags, Lease A (${leaseA.fileName}) appears more favorable. However, review all clauses and consider location, amenities, and personal needs.`,
      type: 'better'
    });
  } else if (scoreB > scoreA) {
    insights.push({
      icon: '🏆',
      title: 'Overall: Lease B Appears Better',
      description: `Based on rent, deposit, and red flags, Lease B (${leaseB.fileName}) appears more favorable. However, review all clauses and consider location, amenities, and personal needs.`,
      type: 'better'
    });
  } else {
    insights.push({
      icon: '⚖️',
      title: 'Leases Are Comparable',
      description: 'Both leases have similar financial terms and risk profiles. Your choice may depend on location, property condition, and landlord responsiveness.',
      type: 'neutral'
    });
  }

  return insights;
}
