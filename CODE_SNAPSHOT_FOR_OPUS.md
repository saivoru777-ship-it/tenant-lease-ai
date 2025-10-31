# 📸 Complete Code Snapshot for Claude Opus

## ⚠️ CRITICAL FILE: background.js (BROKEN)

**File:** `/Users/prethamsai/tenant-lease-ai/extension/background.js`
**Status:** ❌ Service worker registration failing
**Error:** "Invalid regular expression: /\[\/g: Unterminated group" at line 162

### Complete background.js Code:

```javascript
// Background service worker for Tenant Lease AI

console.log('=== BACKGROUND SCRIPT LOADED ===');

// Listen for installation
chrome.runtime.onInstalled.addListener(() => {
  console.log('Tenant Lease AI installed!');

  // Set default settings
  chrome.storage.local.set({
    apiKey: '',
    selectedState: 'auto',
    privacyMode: true
  });
});

// Listen for messages from popup/content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('=== BACKGROUND: Message received ===', request);

  if (request.action === 'analyzeLease') {
    console.log('BACKGROUND: Processing analyzeLease action');
    handleLeaseAnalysis(request.data)
      .then(result => {
        console.log('BACKGROUND: Sending response back to popup');
        sendResponse(result);
      })
      .catch(error => {
        console.error('BACKGROUND: Error in handleLeaseAnalysis:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true; // Keep channel open for async response
  }

  if (request.action === 'askQuestion') {
    console.log('BACKGROUND: Processing askQuestion action');
    handleQuestion(request.data)
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }

  console.log('BACKGROUND: Unknown action:', request.action);
});

// Main lease analysis handler
async function handleLeaseAnalysis(data) {
  console.log('=== BACKGROUND: Starting lease analysis ===');
  try {
    const { fileData, fileName } = data;
    console.log('BACKGROUND: Analyzing file:', fileName);
    console.log('BACKGROUND: File data array length:', fileData.length);

    // Step 1: Extract text from PDF (simplified approach)
    console.log('BACKGROUND: Step 1 - Extracting text from PDF...');
    updateStatus('Extracting text from PDF...');
    const pdfText = await extractTextSimple(fileData);

    if (!pdfText || pdfText.length < 100) {
      throw new Error('Could not extract enough text from PDF. The file may be an image scan (OCR not yet implemented) or corrupted.');
    }
    console.log('BACKGROUND: Extracted text length:', pdfText.length);

    // Step 2: Detect jurisdiction
    console.log('BACKGROUND: Step 2 - Detecting jurisdiction...');
    updateStatus('Detecting jurisdiction...');
    const jurisdiction = detectJurisdiction(pdfText);
    console.log('BACKGROUND: Detected jurisdiction:', jurisdiction);

    // Step 3: Load relevant statutes
    console.log('BACKGROUND: Step 3 - Loading statutes for', jurisdiction.state);
    updateStatus('Loading tenant laws...');
    const statutes = await loadStatutes(jurisdiction.state);
    console.log('BACKGROUND: Loaded', statutes.length, 'statutes');

    // Step 4: Analyze with AI
    console.log('BACKGROUND: Step 4 - Calling OpenAI API...');
    updateStatus('Analyzing clauses...');
    const analysis = await analyzeWithAI(pdfText, statutes, jurisdiction);
    console.log('BACKGROUND: AI analysis complete');

    // Step 5: Detect red flags
    console.log('BACKGROUND: Step 5 - Detecting red flags...');
    updateStatus('Detecting red flags...');
    const flags = detectRedFlags(analysis, statutes);
    console.log('BACKGROUND: Found', flags.length, 'red flags');

    // Step 6: Store results
    const result = {
      fileName,
      uploadDate: new Date().toISOString(),
      jurisdiction,
      summary: analysis.summary,
      clauses: analysis.clauses,
      facts: analysis.facts,
      flags,
      rawText: pdfText.substring(0, 5000), // Store first 5000 chars for Q&A
      clauseCount: analysis.clauses.length,
      flagCount: flags.length
    };

    console.log('BACKGROUND: Storing results...');
    await chrome.storage.local.set({ currentAnalysis: result });

    console.log('=== BACKGROUND: Analysis complete ===');
    return { success: true, analysis: result };
  } catch (error) {
    console.error('=== BACKGROUND: Analysis error ===', error);
    return { success: false, error: error.message };
  }
}

// ⚠️⚠️⚠️ PROBLEMATIC FUNCTION - Contains regex syntax error ⚠️⚠️⚠️
// Improved PDF text extraction
async function extractTextSimple(fileDataArray) {
  const uint8Array = new Uint8Array(fileDataArray);
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const pdfData = decoder.decode(uint8Array);

  let extractedText = '';

  // Method 1: Extract from BT/ET (BeginText/EndText) blocks
  const textBlockRegex = /BT\s+(.*?)\s+ET/gs;
  let match;
  while ((match = textBlockRegex.exec(pdfData)) !== null) {
    const block = match[1];

    // Extract text from Tj and TJ operators
    const tjRegex = /\((.*?)\)\s*Tj/g;
    let tjMatch;
    while ((tjMatch = tjRegex.exec(block)) !== null) {
      extractedText += tjMatch[1] + ' ';
    }

    // Extract from TJ arrays
    const tjArrayRegex = /\[(.*?)\]\s*TJ/g;
    let tjArrayMatch;
    while ((tjArrayMatch = tjArrayRegex.exec(block)) !== null) {
      const arrayContent = tjArrayMatch[1];
      // Extract strings from array
      const stringsInArray = arrayContent.match(/\(([^)]+)\)/g);
      if (stringsInArray) {
        stringsInArray.forEach(str => {
          extractedText += str.replace(/[()]/g, '') + ' ';
        });
      }
    }
  }

  // Method 2: Look for text in stream objects if Method 1 didn't work well
  if (extractedText.length < 200) {
    const streamRegex = /stream\s+(.*?)\s+endstream/gs;
    while ((match = streamRegex.exec(pdfData)) !== null) {
      const content = match[1];

      // ⚠️ LINE 156 - ERROR REPORTED HERE ⚠️
      // Extract printable ASCII and common symbols
      const readable = content.replace(/[^\x20-\x7E\n\r]/g, ' ');

      // ⚠️ LINE 159 - ALSO POTENTIALLY PROBLEMATIC ⚠️
      // Look for patterns that indicate real text
      if (readable.match(/[a-zA-Z]{3,}/)) {
        extractedText += readable + ' ';
      }
    }
  }

  // Method 3: Fallback - extract any readable text
  if (extractedText.length < 100) {
    extractedText = pdfData.replace(/[^\x20-\x7E\n\r]/g, ' ');
  }

  // Clean up extracted text
  extractedText = extractedText
    // Decode common PDF escape sequences
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')    // Previously fixed: was /\\(/g
    .replace(/\\\)/g, ')')    // Previously fixed: was /\\)/g
    .replace(/\\\\/g, '\\')
    // Clean up whitespace
    .replace(/\s+/g, ' ')
    .replace(/\n\s+\n/g, '\n\n')
    .trim();

  console.log('Extracted text length:', extractedText.length);
  console.log('First 500 chars:', extractedText.substring(0, 500));

  return extractedText;
}

// Improved jurisdiction detection
function detectJurisdiction(text) {
  const lowerText = text.toLowerCase();

  const states = {
    'indiana': { code: 'IN', name: 'Indiana' },
    'indianapolis': { code: 'IN', name: 'Indiana' },
    'california': { code: 'CA', name: 'California' },
    'new york': { code: 'NY', name: 'New York' },
    'texas': { code: 'TX', name: 'Texas' },
    'florida': { code: 'FL', name: 'Florida' },
    'illinois': { code: 'IL', name: 'Illinois' },
    'massachusetts': { code: 'MA', name: 'Massachusetts' },
    'washington': { code: 'WA', name: 'Washington' },
    'pennsylvania': { code: 'PA', name: 'Pennsylvania' },
    'colorado': { code: 'CO', name: 'Colorado' }
  };

  // Try multiple detection methods
  for (const [keyword, stateInfo] of Object.entries(states)) {
    // Method 1: State name patterns
    if (lowerText.match(new RegExp(`\\bstate of ${keyword}\\b`, 'i')) ||
        lowerText.match(new RegExp(`\\b${keyword} law\\b`, 'i')) ||
        lowerText.match(new RegExp(`\\bin ${keyword}\\b`, 'i')) ||
        lowerText.match(new RegExp(`\\b${keyword},\\s*(\\d{5})\\b`, 'i'))) {  // City, ZIP

      console.log(`Detected jurisdiction: ${stateInfo.name} via keyword "${keyword}"`);

      return {
        state: stateInfo.code,
        city: null,
        confidence: 0.9
      };
    }
  }

  // Method 2: ZIP code detection
  const zipMatch = lowerText.match(/\b(\d{5})(?:-\d{4})?\b/);
  if (zipMatch) {
    const zip = zipMatch[1];
    const zipPrefix = parseInt(zip.substring(0, 2));

    const zipRanges = {
      46: 'IN', 47: 'IN',  // Indiana
      90: 'CA', 91: 'CA', 92: 'CA', 93: 'CA', 94: 'CA', 95: 'CA', 96: 'CA',  // California
      10: 'NY', 11: 'NY', 12: 'NY', 13: 'NY', 14: 'NY',  // New York
      75: 'TX', 76: 'TX', 77: 'TX', 78: 'TX', 79: 'TX',  // Texas
      32: 'FL', 33: 'FL', 34: 'FL',  // Florida
      60: 'IL', 61: 'IL', 62: 'IL',  // Illinois
      01: 'MA', 02: 'MA',  // Massachusetts
      98: 'WA', 99: 'WA',  // Washington
      15: 'PA', 16: 'PA', 17: 'PA', 18: 'PA', 19: 'PA',  // Pennsylvania
      80: 'CO', 81: 'CO'  // Colorado
    };

    if (zipRanges[zipPrefix]) {
      console.log(`Detected jurisdiction via ZIP: ${zip} -> ${zipRanges[zipPrefix]}`);
      return {
        state: zipRanges[zipPrefix],
        city: null,
        confidence: 0.7
      };
    }
  }

  console.log('Could not detect jurisdiction');
  return {
    state: 'Unknown',
    city: null,
    confidence: 0.0
  };
}

// Load statute pack for state
async function loadStatutes(state) {
  try {
    const response = await fetch(chrome.runtime.getURL(`data/statutes/${state}.json`));
    const data = await response.json();
    return data.sections || [];
  } catch (error) {
    console.error(`Could not load statutes for ${state}:`, error);
    return [];
  }
}

// Analyze with OpenAI API
async function analyzeWithAI(leaseText, statutes, jurisdiction) {
  console.log('BACKGROUND API: Getting API key from storage...');
  const settings = await chrome.storage.local.get(['apiKey']);

  console.log('BACKGROUND API: API key retrieved:', settings.apiKey ? 'YES (length: ' + settings.apiKey.length + ')' : 'NO');

  if (!settings.apiKey) {
    throw new Error('OpenAI API key not configured. Please add it in Settings.');
  }

  const prompt = buildAnalysisPrompt(leaseText, statutes, jurisdiction);
  console.log('BACKGROUND API: Prompt length:', prompt.length);

  try {
    console.log('BACKGROUND API: Making fetch request to OpenAI...');
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${settings.apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a tenant-first assistant. Extract key information from leases and provide educational guidance (not legal advice). Always respond with valid JSON.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 2000,
        response_format: { type: 'json_object' }
      })
    });

    console.log('BACKGROUND API: Fetch response status:', response.status, response.statusText);

    if (!response.ok) {
      const errorData = await response.json();
      console.error('BACKGROUND API: OpenAI error response:', errorData);
      throw new Error(`OpenAI API error: ${errorData.error?.message || response.statusText}`);
    }

    console.log('BACKGROUND API: Parsing response...');
    const data = await response.json();
    console.log('BACKGROUND API: Response received, parsing JSON...');
    const parsedResult = JSON.parse(data.choices[0].message.content);
    console.log('BACKGROUND API: Successfully parsed AI response');
    console.log('BACKGROUND API: AI returned data:', JSON.stringify(parsedResult, null, 2));
    return parsedResult;
  } catch (error) {
    console.error('BACKGROUND API: Error occurred:', error);
    throw error;
  }
}

// Build analysis prompt (IMPROVED)
function buildAnalysisPrompt(leaseText, statutes, jurisdiction) {
  const statuteText = statutes.map(s => `${s.citation}: ${s.summary}`).join('\n');

  return `You are a lease analysis AI. Extract information from this ACTUAL lease document. DO NOT use placeholder or example data.

CRITICAL RULES:
- If you CANNOT find a specific piece of information in the lease text, use null or omit the field
- NEVER use placeholder data like "123 Main St" or "City, State ZIP"
- NEVER use example names like "John Doe" or "Jane Smith"
- Extract ONLY what is actually written in the lease document
- If address is not found, set property_address to null
- If names are not found, set landlord_name and tenant_name to null

Return JSON in this exact format:
{
  "summary": "2-3 sentence overview of what THIS SPECIFIC lease says",
  "clauses": [
    {"label": "Rent", "text": "exact text copied from lease about rent", "page": 1},
    {"label": "SecurityDeposit", "text": "exact text from lease about deposit", "page": 1}
  ],
  "facts": {
    "rent_amount": "exact dollar amount from lease or null",
    "lease_start_date": "YYYY-MM-DD format or null",
    "lease_end_date": "YYYY-MM-DD format or null",
    "security_deposit": "exact dollar amount from lease or null",
    "late_fee": "exact text about late fees or null",
    "property_address": "FULL address from lease or null",
    "landlord_name": "exact name from lease or null",
    "tenant_name": "exact name from lease or null"
  }
}

CLAUSE TYPES TO FIND: Rent, SecurityDeposit, LateFees, Entry, Maintenance, Pets, Parking, Utilities, EarlyTermination, Subletting, Renewal, Default, Alterations, Notices

ACTUAL LEASE TEXT TO ANALYZE:
${leaseText.substring(0, 8000)}

TENANT LAWS FOR ${jurisdiction.state}:
${statuteText}

REMEMBER: Extract ONLY real data from the actual lease text above. Use null for missing information. NO placeholders!`;
}

// Detect red flags (IMPROVED VERSION)
function detectRedFlags(analysis, statutes) {
  const flags = [];
  const fullText = JSON.stringify(analysis.clauses).toLowerCase();

  // 1. Check late fees (ENHANCED)
  if (analysis.facts.late_fee) {
    const lateFeeMatch = analysis.facts.late_fee.match(/\$?(\d+)/);
    const rentMatch = analysis.facts.rent_amount?.match(/\$?(\d+)/);

    if (lateFeeMatch && rentMatch) {
      const lateFee = parseFloat(lateFeeMatch[1]);
      const rent = parseFloat(rentMatch[1]);
      const ratio = lateFee / rent;

      if (ratio > 0.50) {
        // Extremely high late fee
        flags.push({
          severity: 'potentially_unlawful',
          title: 'Extremely High Late Fee',
          description: `Late fee of $${lateFee} is ${Math.round(ratio*100)}% of monthly rent. Most states cap late fees at 5-10% of rent. This appears excessive and may violate local law.`
        });
      } else if (ratio > 0.10) {
        flags.push({
          severity: 'review',
          title: 'High Late Fee',
          description: `Late fee of $${lateFee} is ${Math.round(ratio*100)}% of monthly rent. Some states cap late fees at 5-10% of rent. Check if this complies with local law.`
        });
      }
    }
  }

  // 2. Check security deposit
  if (analysis.facts.security_deposit && analysis.facts.rent_amount) {
    const depositMatch = analysis.facts.security_deposit.match(/\$?(\d+)/);
    const rentMatch = analysis.facts.rent_amount.match(/\$?(\d+)/);

    if (depositMatch && rentMatch) {
      const deposit = parseFloat(depositMatch[1]);
      const rent = parseFloat(rentMatch[1]);
      const months = deposit / rent;

      if (months > 2) {
        flags.push({
          severity: 'review',
          title: 'High Security Deposit',
          description: `Security deposit of $${deposit} is ${months.toFixed(1)} months of rent. Many states limit deposits to 1-2 months rent. Verify this is legal in your jurisdiction.`
        });
      }
    }
  }

  // 3. Comprehensive red flag keywords (EXPANDED)
  const redFlagPatterns = [
    // Illegal clauses
    { pattern: /non-?refundable\s+deposit/i, severity: 'potentially_unlawful', title: 'Non-Refundable Deposit Clause', description: 'Security deposits must typically be refundable in most states. This clause may be unenforceable.' },
    { pattern: /waive.*habitability/i, severity: 'potentially_unlawful', title: 'Waiver of Habitability Rights', description: 'You cannot waive your right to habitable housing. This clause is likely illegal.' },
    { pattern: /enter\s+(at\s+)?any\s+time/i, severity: 'potentially_unlawful', title: 'Unrestricted Entry Clause', description: 'Landlords must provide notice (usually 24-48 hours) before entering. Unrestricted entry violates tenant privacy rights.' },
    { pattern: /waive.*right\s+to\s+sue/i, severity: 'potentially_unlawful', title: 'Waiver of Right to Sue', description: 'You cannot waive your right to take legal action. This clause is likely unenforceable.' },
    { pattern: /automatic\s+renewal/i, severity: 'review', title: 'Automatic Renewal Clause', description: 'Lease automatically renews unless you give notice. Make sure you understand the notice period requirements.' },

    // Concerning clauses
    { pattern: /as-?is\s+condition/i, severity: 'review', title: 'As-Is Condition Clause', description: 'Property is rented in current condition. Landlord may still be responsible for major repairs and habitability issues.' },
    { pattern: /jointly\s+and\s+severally\s+liable/i, severity: 'review', title: 'Joint and Several Liability', description: "Each roommate can be held responsible for the full rent amount if others don't pay. Consider the risks carefully." },
    { pattern: /liquidated\s+damages/i, severity: 'review', title: 'Liquidated Damages Clause', description: 'Pre-set penalty amounts for breaking the lease. Verify these amounts are reasonable and not punitive.' },
    { pattern: /confession\s+of\s+judgment/i, severity: 'potentially_unlawful', title: 'Confession of Judgment', description: 'This allows landlord to obtain judgment without trial. Illegal in most states for residential leases.' },
    { pattern: /subordination/i, severity: 'review', title: 'Subordination Clause', description: 'Your lease may be terminated if property is foreclosed. Understand this risk.' },

    // Entry and privacy
    { pattern: /without\s+(prior\s+)?notice/i, severity: 'potentially_unlawful', title: 'Entry Without Notice', description: 'Most states require 24-48 hours notice before landlord entry, except emergencies.' },
    { pattern: /landlord\s+may\s+enter/i, severity: 'info', title: 'Entry Rights Specified', description: 'Review the notice requirements. Most states require reasonable notice (24-48 hours).' },

    // Financial
    { pattern: /non-?refundable\s+fee/i, severity: 'review', title: 'Non-Refundable Fees', description: 'Check if these fees are allowed in your state. Some states prohibit non-refundable fees.' },
    { pattern: /move-?in\s+fee/i, severity: 'info', title: 'Move-In Fee', description: 'Additional upfront cost. Verify this is not disguised as a deposit.' },
    { pattern: /administrative\s+fee/i, severity: 'info', title: 'Administrative Fees', description: 'Extra charges beyond rent. Confirm what these cover.' },

    // Maintenance and repairs
    { pattern: /tenant\s+responsible\s+for\s+all\s+repairs/i, severity: 'review', title: 'Tenant Liable for All Repairs', description: 'Landlord is usually responsible for major repairs and maintaining habitability. This may be overly broad.' },
    { pattern: /waive.*repair/i, severity: 'potentially_unlawful', title: 'Waiver of Repair Rights', description: 'Landlord must maintain habitable conditions. You cannot waive this right.' },

    // Eviction and termination
    { pattern: /evict.*without\s+(notice|cause)/i, severity: 'potentially_unlawful', title: 'Eviction Without Cause', description: 'Most states require proper notice and just cause for eviction. This clause may violate tenant protections.' },
    { pattern: /self-?help\s+eviction/i, severity: 'potentially_unlawful', title: 'Self-Help Eviction', description: 'Landlord cannot force you out without court process. Self-help eviction is illegal in all states.' },
    { pattern: /lockout/i, severity: 'potentially_unlawful', title: 'Lockout Provision', description: 'Landlord cannot lock you out without court order. This is illegal.' },

    // Other concerning terms
    { pattern: /criminal\s+background\s+check.*ongoing/i, severity: 'review', title: 'Ongoing Background Checks', description: 'Continuous monitoring may violate privacy. Initial check is standard, ongoing checks are unusual.' },
    { pattern: /waive.*notice/i, severity: 'review', title: 'Waiver of Notice Rights', description: 'You may be waiving important notice rights. Review what specific notices are being waived.' }
  ];

  // Check all clauses for red flag patterns
  (analysis.clauses || []).forEach(clause => {
    const clauseText = clause.text;
    redFlagPatterns.forEach(({ pattern, severity, title, description }) => {
      if (pattern.test(clauseText)) {
        // Avoid duplicate flags
        if (!flags.some(f => f.title === title)) {
          flags.push({
            severity,
            title,
            description: `Found in ${clause.label}: ${description}`,
            clauseLabel: clause.label
          });
        }
      }
    });
  });

  return flags;
}

// Handle Q&A
async function handleQuestion(data) {
  const { question, analysis } = data;
  const settings = await chrome.storage.local.get(['apiKey']);

  if (!settings.apiKey) {
    throw new Error('OpenAI API key not configured.');
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${settings.apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a tenant-first assistant. Answer questions about leases based on provided context. Provide educational guidance only, not legal advice.'
          },
          {
            role: 'user',
            content: `Based on this lease summary:\n${JSON.stringify(analysis.summary)}\n\nAnswer this question: ${question}`
          }
        ],
        temperature: 0.3,
        max_tokens: 500
      })
    });

    if (!response.ok) {
      throw new Error('Failed to get answer from OpenAI');
    }

    const data = await response.json();
    return { success: true, answer: data.choices[0].message.content };
  } catch (error) {
    console.error('Q&A error:', error);
    throw error;
  }
}

// Update processing status
function updateStatus(status) {
  chrome.runtime.sendMessage({ action: 'updateStatus', status });
}
```

---

## 📋 manifest.json

**File:** `/Users/prethamsai/tenant-lease-ai/extension/manifest.json`
**Status:** ✅ Valid

```json
{
  "manifest_version": 3,
  "name": "Tenant Lease AI",
  "version": "1.0.1",
  "description": "Understand your lease with AI. Get instant analysis, red flags, and answers backed by local tenant laws.",
  "permissions": [
    "storage",
    "sidePanel",
    "tabs"
  ],
  "host_permissions": [
    "https://api.openai.com/*"
  ],
  "icons": {
    "16": "icon16.png",
    "48": "icon48.png",
    "128": "icon128.png"
  },
  "action": {
    "default_popup": "popup/popup.html",
    "default_icon": {
      "16": "icon16.png",
      "48": "icon48.png",
      "128": "icon128.png"
    }
  },
  "side_panel": {
    "default_path": "sidepanel/sidepanel.html"
  },
  "background": {
    "service_worker": "background.js"
  },
  "options_page": "settings.html",
  "web_accessible_resources": [
    {
      "resources": ["data/statutes/*.json"],
      "matches": ["<all_urls>"]
    }
  ],
  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'"
  }
}
```

---

## 🔍 REGEX ANALYSIS

### Problematic Regex Patterns Identified:

**Pattern 1 (Line 156 & 167):**
```javascript
/[^\x20-\x7E\n\r]/g
```
- **Purpose:** Match non-printable characters (keep only ASCII 32-126 plus newlines)
- **Issue:** Chrome might interpret `\x7E` differently
- **Alternative:** Use `/[\x00-\x1F\x7F-\xFF]/g` (inverse logic)

**Pattern 2 (Line 159):**
```javascript
/[a-zA-Z]{3,}/
```
- **Purpose:** Match words with 3+ letters
- **Status:** Should be valid, but might interact poorly with previous regex

### Already Fixed Patterns:

**Pattern 3 (Lines 176-177):**
```javascript
.replace(/\\\(/g, '(')   // ✅ FIXED - was /\\(/g
.replace(/\\\)/g, ')')   // ✅ FIXED - was /\\)/g
```

---

## 🧪 TESTING COMMANDS

```bash
# Navigate to project
cd /Users/prethamsai/tenant-lease-ai/extension

# Check syntax (passes but Chrome still rejects)
node -c background.js

# Alternative: Check with different Node version
node --version
node -c background.js
```

---

## 📌 KEY DEBUGGING NOTES

1. **`node -c` passes** but Chrome rejects - suggests runtime issue not static syntax
2. **Error says "line 162"** but actual regex is on line 156
3. **User reports it "was working before"** - suggests recent change broke it
4. **Two test PDFs available** - both text-based, not corrupted
5. **Service worker shows "inactive"** - complete load failure

---

## ✅ VERIFICATION CHECKLIST FOR OPUS

After fixing, verify:
- [ ] `node -c background.js` passes
- [ ] Extension loads without errors at `chrome://extensions/`
- [ ] Service worker shows "active" (not "inactive")
- [ ] Background console shows `=== BACKGROUND SCRIPT LOADED ===`
- [ ] Can upload PDF without errors
- [ ] PDF text extraction produces readable output
- [ ] OpenAI API is called (check network tab or API dashboard)

---

**End of Code Snapshot**
