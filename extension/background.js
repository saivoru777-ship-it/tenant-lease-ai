// Background service worker for Tenant Lease AI

// Import PDF.js library
importScripts('lib/pdf.min.js');

// Import the worker code directly into this context
importScripts('lib/pdf.worker.min.js');

// Import Tesseract.js for OCR
importScripts('lib/tesseract.min.js');

console.log('=== BACKGROUND SCRIPT LOADED ===');
console.log('PDF.js version:', pdfjsLib.version);
console.log('Tesseract.js loaded:', typeof Tesseract !== 'undefined');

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
    const statuteResult = await loadStatutes(jurisdiction.state);
    const statutes = statuteResult.sections;
    console.log('BACKGROUND: Loaded', statutes.length, 'statutes',
                statuteResult.loaded ? '' : `(not loaded: ${statuteResult.reason})`);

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
      statutes: {
        loaded: statuteResult.loaded,
        sectionCount: statutes.length,
        reason: statuteResult.reason,
        state: jurisdiction.state
      },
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

// PDF text extraction using PDF.js with OCR fallback
async function extractTextSimple(fileDataArray) {
  console.log('=== PDF.js EXTRACTION START ===');

  try {
    const uint8Array = new Uint8Array(fileDataArray);

    // Load the PDF document
    console.log('Loading PDF document with PDF.js...');
    const loadingTask = pdfjsLib.getDocument({ data: uint8Array });
    const pdf = await loadingTask.promise;

    console.log(`PDF loaded successfully. Total pages: ${pdf.numPages}`);

    let fullText = '';

    // Extract text from each page
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      console.log(`Extracting text from page ${pageNum}/${pdf.numPages}...`);

      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();

      // Combine all text items from the page
      const pageText = textContent.items.map(item => item.str).join(' ');
      fullText += pageText + '\n\n';

      console.log(`Page ${pageNum}: extracted ${pageText.length} characters`);
    }

    // Clean up the text and remove problematic characters
    fullText = fullText
      .replace(/\s+/g, ' ')  // Normalize whitespace
      .replace(/\n\s+\n/g, '\n\n')  // Clean up multiple newlines
      // Remove weird symbols that break JSON (font encoding issues)
      .replace(/[✆✁✂✄☎✝✞✟✠✡☛☞✌✍✎✏✑✒✓✔✕✖✗✘✙✚✛✜✢✣✤✥✦✧★✩✪✫✬✭✮✯✰✱✲✳✴✵✶✷✸✹✺✻✼✽✾✿❀❁❂❃❄❅❆❇❈❉❊❋●❍■❏❑▲▼◆❖P◗❘❙❚❯❱❲❳❨❩❬❭❪❫]/g, '')
      // Remove other problematic Unicode characters
      .replace(/[\u2700-\u27BF\u2600-\u26FF]/g, '')  // Dingbats and misc symbols
      .trim();

    console.log('=== PDF.js EXTRACTION RESULTS ===');
    console.log('Total extracted text length:', fullText.length);
    console.log('First 1000 chars:', fullText.substring(0, 1000));
    console.log('==================================');

    // Check if we got enough text - if not, might be scanned/image-based PDF
    if (fullText.length < 500) {
      console.log('⚠️ Very little text extracted - PDF might be scanned. Trying OCR...');
      updateStatus('Document appears to be scanned - running OCR...');
      return await extractWithOCR(uint8Array, pdf);
    }

    return fullText;

  } catch (error) {
    console.error('PDF.js extraction error:', error);
    console.log('Falling back to basic extraction method...');

    // Fallback to basic method if PDF.js fails
    return extractTextFallback(fileDataArray);
  }
}

// OCR extraction for scanned PDFs using Tesseract.js
async function extractWithOCR(uint8Array, pdfDoc) {
  console.log('=== STARTING OCR EXTRACTION ===');

  try {
    let ocrText = '';
    const numPages = pdfDoc.numPages;

    // Process each page with OCR
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      console.log(`OCR: Processing page ${pageNum}/${numPages}...`);
      updateStatus(`Running OCR on page ${pageNum}/${numPages}...`);

      // Get page as canvas/image
      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 2.0 }); // Higher scale for better OCR

      // Create canvas
      const canvas = new OffscreenCanvas(viewport.width, viewport.height);
      const context = canvas.getContext('2d');

      // Render PDF page to canvas
      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise;

      // Convert canvas to blob
      const blob = await canvas.convertToBlob({ type: 'image/png' });

      // Run Tesseract OCR
      console.log(`OCR: Running Tesseract on page ${pageNum}...`);
      const worker = await Tesseract.createWorker('eng');
      const { data: { text } } = await worker.recognize(blob);
      await worker.terminate();

      ocrText += text + '\n\n';
      console.log(`OCR: Page ${pageNum} extracted ${text.length} characters`);
    }

    // Clean up OCR text
    ocrText = ocrText
      .replace(/\s+/g, ' ')
      .replace(/\n\s+\n/g, '\n\n')
      .trim();

    console.log('=== OCR EXTRACTION COMPLETE ===');
    console.log('Total OCR text length:', ocrText.length);
    console.log('First 1000 chars:', ocrText.substring(0, 1000));
    console.log('================================');

    return ocrText;

  } catch (error) {
    console.error('OCR extraction error:', error);
    throw new Error('Could not extract text from scanned PDF. OCR failed: ' + error.message);
  }
}

// Fallback extraction method (improved to filter out garbage)
function extractTextFallback(fileDataArray) {
  console.log('Using fallback extraction method...');

  const uint8Array = new Uint8Array(fileDataArray);
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const pdfData = decoder.decode(uint8Array);

  let extractedText = '';

  // Extract text between parentheses, but be more selective
  const parenthesesRegex = /\(([^)]{3,})\)/g;
  let match;
  let goodStrings = 0;
  let badStrings = 0;

  while ((match = parenthesesRegex.exec(pdfData)) !== null) {
    const text = match[1];

    // More strict filtering to avoid garbage
    // Must have letters and look like real text
    const hasLetters = text.match(/[a-zA-Z]{3,}/);
    const hasControlChars = text.match(/[\x00-\x08\x0B-\x0C\x0E-\x1F]/);
    const hasWeirdSymbols = text.match(/[����]/);
    const hasTooManySymbols = (text.match(/[^a-zA-Z0-9\s.,;:!?()\-$%'"]/g) || []).length > text.length * 0.3;

    // Only include if it looks like real text
    if (hasLetters && !hasControlChars && !hasWeirdSymbols && !hasTooManySymbols) {
      extractedText += text + ' ';
      goodStrings++;
    } else {
      badStrings++;
    }
  }

  console.log(`Fallback stats: ${goodStrings} good strings, ${badStrings} bad strings filtered out`);

  // Clean up
  extractedText = extractedText
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/\s+/g, ' ')
    .trim();

  console.log('Fallback extraction length:', extractedText.length);
  console.log('First 1000 chars of fallback:', extractedText.substring(0, 1000));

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

/**
 * Two-letter state code -> statute pack filename.
 *
 * detectJurisdiction yields a code ("IN"); the packs are named for the state
 * ("Indiana.json"). Without this map every fetch 404'd and loadStatutes
 * silently returned [], so analyses ran with no statutory context and the UI
 * had no way to tell that apart from a clean lease.
 */
const STATUTE_FILES = {
  IN: 'Indiana',
  CA: 'California',
  NY: 'NewYork',
  TX: 'Texas',
  FL: 'Florida',
  IL: 'Illinois',
  MA: 'Massachusetts',
  WA: 'Washington',
  PA: 'Pennsylvania',
  CO: 'Colorado'
};

/**
 * Load the statute pack for a state code.
 *
 * Returns the outcome rather than a bare array so callers can distinguish
 * "no statutes apply" from "we could not load the statutes", and surface the
 * difference to the user.
 *
 * @param {string} state two-letter code, or "Unknown"
 * @returns {Promise<{sections: Array, loaded: boolean, reason: string|null}>}
 */
async function loadStatutes(state) {
  if (!state || state === 'Unknown') {
    return { sections: [], loaded: false, reason: 'jurisdiction_not_detected' };
  }

  const fileName = STATUTE_FILES[state];
  if (!fileName) {
    console.warn(`No statute pack available for ${state}`);
    return { sections: [], loaded: false, reason: 'state_not_covered' };
  }

  try {
    const response = await fetch(chrome.runtime.getURL(`data/statutes/${fileName}.json`));
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} for ${fileName}.json`);
    }
    const data = await response.json();
    const sections = data.sections || [];
    console.log(`Loaded ${sections.length} statute sections for ${state} (${fileName}.json)`);
    return { sections, loaded: true, reason: null };
  } catch (error) {
    console.error(`Could not load statutes for ${state}:`, error);
    return { sections: [], loaded: false, reason: 'load_failed' };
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
    console.log('BACKGROUND API: Raw AI message content:', data.choices[0].message.content);

    let parsedResult;
    try {
      parsedResult = JSON.parse(data.choices[0].message.content);
    } catch (jsonError) {
      console.error('BACKGROUND API: Failed to parse JSON response:', jsonError);
      console.error('BACKGROUND API: Problematic JSON string:', data.choices[0].message.content.substring(0, 500));

      // Try to fix common JSON issues
      let fixedJson = data.choices[0].message.content
        .replace(/[\u0000-\u001F\u007F-\u009F]/g, '') // Remove control characters
        .replace(/\\/g, '\\\\') // Escape backslashes
        .replace(/\n/g, '\\n'); // Escape newlines

      try {
        parsedResult = JSON.parse(fixedJson);
        console.log('BACKGROUND API: Successfully parsed after cleanup');
      } catch (retryError) {
        throw new Error('AI returned invalid JSON format. Please try again.');
      }
    }

    console.log('BACKGROUND API: Successfully parsed AI response');
    console.log('BACKGROUND API: AI returned data:', JSON.stringify(parsedResult, null, 2));
    console.log('BACKGROUND API: Facts object:', JSON.stringify(parsedResult.facts, null, 2));
    console.log('BACKGROUND API: Clauses count:', parsedResult.clauses?.length || 0);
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
- DO NOT include special symbols or Unicode characters in your response (symbols like ✆ ✁ ✂ etc.)
- Use only standard ASCII text in your JSON response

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

CLAUSE TYPES TO FIND: Rent, SecurityDeposit, LateFees, Entry, Maintenance, Pets, Parking, Utilities, EarlyTermination, Subletting, Renewal, Default, Alterations, Notices, RentIncreases, Insurance, AttorneyFees, Occupancy, SecurityDepositReturn, EvictionProcess, PetDeposit, GuestPolicy, SmokingPolicy, RepairRequests

ACTUAL LEASE TEXT TO ANALYZE:
${leaseText.substring(0, 8000)}

TENANT LAWS FOR ${jurisdiction.state}:
${statuteText}

REMEMBER: Extract ONLY real data from the actual lease text above. Use null for missing information. NO placeholders!`;
}

/**
 * Parse a dollar amount out of free text.
 *
 * The previous pattern was /\$?(\d+)/, which stops at the first non-digit:
 * "$1,200" parsed as 1, so a $50 late fee computed as 5000% of rent and
 * tripped the potentially_unlawful threshold. Handles thousands separators,
 * decimals, and amounts written with surrounding words.
 *
 * @param {string} text e.g. "$1,200.00 per month"
 * @returns {number|null} 1200 for the example above, null if no amount found
 */
function parseMoney(text) {
  if (typeof text !== 'string') return null;

  // Digits with optional comma groups and optional cents.
  const match = text.match(/\$?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/);
  if (!match) return null;

  const value = parseFloat(match[1].replace(/,/g, ''));
  return Number.isFinite(value) ? value : null;
}

// Detect red flags (IMPROVED VERSION)
function detectRedFlags(analysis, statutes) {
  const flags = [];
  const fullText = JSON.stringify(analysis.clauses).toLowerCase();

  // 1. Check late fees (ENHANCED)
  if (analysis.facts.late_fee) {
    const lateFee = parseMoney(analysis.facts.late_fee);
    const rent = parseMoney(analysis.facts.rent_amount);

    if (lateFee !== null && rent !== null && rent > 0) {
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
    const deposit = parseMoney(analysis.facts.security_deposit);
    const rent = parseMoney(analysis.facts.rent_amount);

    if (deposit !== null && rent !== null && rent > 0) {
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
    { pattern: /waive.*notice/i, severity: 'review', title: 'Waiver of Notice Rights', description: 'You may be waiving important notice rights. Review what specific notices are being waived.' },

    // NEW: Rent increase red flags
    { pattern: /rent.*increase.*(\d+)%/i, severity: 'review', title: 'Rent Increase Clause', description: 'Check if the rent increase percentage is reasonable. Some cities have rent control caps (typically 3-10% annually).' },
    { pattern: /rent.*increase.*discretion/i, severity: 'review', title: 'Unlimited Rent Increases', description: 'Landlord can increase rent at their discretion. Check local rent control laws for caps.' },

    // NEW: Insurance red flags
    { pattern: /require.*insurance.*\$(\d+)/i, severity: 'info', title: 'Renter\'s Insurance Required', description: 'You must carry renter\'s insurance. Check if the coverage amount required is reasonable (typically $100K-300K).' },
    { pattern: /tenant.*liable.*damage/i, severity: 'review', title: 'Broad Liability Clause', description: 'You may be liable for damages beyond normal wear and tear. Consider renter\'s insurance with liability coverage.' },

    // NEW: Attorney fees red flags
    { pattern: /tenant.*pay.*attorney.*fees/i, severity: 'review', title: 'One-Sided Attorney Fees', description: 'You pay landlord\'s legal fees if you lose, but landlord may not pay yours. This is one-sided.' },
    { pattern: /prevailing.*party.*attorney.*fees/i, severity: 'info', title: 'Prevailing Party Pays', description: 'Winner of any legal dispute gets attorney fees paid. This is fair to both parties.' },

    // NEW: Occupancy red flags
    { pattern: /occupant.*limit.*(\d+)/i, severity: 'review', title: 'Occupancy Limit', description: 'Check if occupancy limits comply with local fair housing laws. Limits should typically allow 2 people per bedroom.' },
    { pattern: /no.*children/i, severity: 'potentially_unlawful', title: 'Discriminatory Occupancy', description: 'Restrictions on children violate Fair Housing Act. This clause is illegal.' },

    // NEW: Deposit return red flags
    { pattern: /deposit.*return.*(\d+)\s*days/i, severity: 'info', title: 'Deposit Return Timeline', description: 'Review the timeline for deposit return. Most states require 14-60 days.' },
    { pattern: /no.*deposit.*return/i, severity: 'potentially_unlawful', title: 'Non-Refundable Deposit', description: 'Security deposits must be refundable in most states. Only specific fees can be non-refundable.' },
    { pattern: /deposit.*deduction.*cleaning/i, severity: 'review', title: 'Automatic Cleaning Deduction', description: 'Check if cleaning fees can be deducted automatically or only for damage beyond normal wear.' },

    // NEW: Guest policy red flags
    { pattern: /no.*guests/i, severity: 'review', title: 'Guest Prohibition', description: 'Complete prohibition on guests may be unreasonable. Check if this complies with local tenant rights.' },
    { pattern: /guest.*(\d+)\s*day/i, severity: 'info', title: 'Guest Duration Limit', description: 'Guests are limited to specific timeframes. Exceeding this may violate your lease or trigger occupancy issues.' },
    { pattern: /guest.*approval/i, severity: 'review', title: 'Guest Approval Required', description: 'Landlord approval needed for guests. This may be overly restrictive depending on duration.' },

    // NEW: Smoking policy red flags
    { pattern: /no.*smoking/i, severity: 'info', title: 'No Smoking Policy', description: 'Smoking is prohibited. Violations may result in fines or lease termination.' },
    { pattern: /smoking.*fine.*\$(\d+)/i, severity: 'review', title: 'Smoking Violation Fine', description: 'Check if the fine amount is reasonable and clearly stated.' },

    // NEW: Pet deposit red flags
    { pattern: /pet.*deposit.*non-?refundable/i, severity: 'review', title: 'Non-Refundable Pet Deposit', description: 'Some states prohibit non-refundable pet deposits. Check local laws.' },
    { pattern: /pet.*fee.*\$(\d+)/i, severity: 'info', title: 'Pet Fee Amount', description: 'Review pet fees and deposits. Typical range is $200-500 per pet.' },
    { pattern: /pet.*rent/i, severity: 'info', title: 'Pet Rent', description: 'Additional monthly rent for pets. This is separate from deposits and is non-refundable.' },

    // NEW: Repair request red flags
    { pattern: /repair.*request.*writing/i, severity: 'info', title: 'Written Repair Requests Required', description: 'All repair requests must be in writing. Keep copies of all communications.' },
    { pattern: /repair.*(\d+)\s*days/i, severity: 'review', title: 'Repair Response Timeline', description: 'Check if the repair response time is reasonable. Emergency repairs should be immediate; routine repairs typically 30 days max.' },
    { pattern: /tenant.*responsible.*repair/i, severity: 'review', title: 'Tenant Repair Responsibility', description: 'Review what repairs you are responsible for. Landlord must maintain habitability and major systems.' },

    // ADDITIONAL: Financial red flags
    { pattern: /convenience.*fee/i, severity: 'review', title: 'Convenience Fee for Payment', description: 'Extra charges for online/card payments. Some states prohibit passing credit card fees to tenants.' },
    { pattern: /application.*fee.*\$(\d+)/i, severity: 'review', title: 'Application Fee', description: 'Check if application fee is reasonable. Many states cap this at $30-75.' },
    { pattern: /move.?in.*fee/i, severity: 'review', title: 'Move-In Fee', description: 'Additional upfront cost. Verify this is not a disguised security deposit.' },
    { pattern: /month.?to.?month.*increase/i, severity: 'review', title: 'Month-to-Month Rent Premium', description: 'Higher rent for month-to-month tenancy. Understand the cost difference.' },

    // ADDITIONAL: Privacy and surveillance
    { pattern: /video.*surveillance.*inside/i, severity: 'potentially_unlawful', title: 'Indoor Surveillance', description: 'Video surveillance inside units violates tenant privacy rights. This is likely illegal.' },
    { pattern: /smart.*device.*landlord.*access/i, severity: 'review', title: 'Smart Device Landlord Access', description: 'Landlord has access to smart home devices. This may compromise your privacy.' },
    { pattern: /inspect.*weekly|inspect.*daily/i, severity: 'review', title: 'Excessive Inspections', description: 'Frequent inspections may violate privacy rights. Most states allow quarterly inspections at most.' },

    // ADDITIONAL: Termination and penalties
    { pattern: /break.*lease.*(\d+)\s*month/i, severity: 'review', title: 'Lease Break Penalty', description: 'Review the penalty for breaking the lease. Check if it exceeds actual damages landlord would incur.' },
    { pattern: /holdover.*(\d+)x.*rent/i, severity: 'review', title: 'Holdover Rent Multiplier', description: 'Staying past lease end triggers higher rent. Common range is 1.5-2x; anything higher may be excessive.' },
    { pattern: /forfeiture.*deposit.*terminate/i, severity: 'review', title: 'Deposit Forfeiture on Early Termination', description: 'Automatic loss of deposit if you terminate early. This may exceed actual damages.' },

    // ADDITIONAL: Maintenance obligations
    { pattern: /tenant.*hvac.*service/i, severity: 'review', title: 'Tenant HVAC Maintenance', description: 'You may be responsible for HVAC servicing. Landlord typically maintains major systems.' },
    { pattern: /tenant.*structural.*repair/i, severity: 'potentially_unlawful', title: 'Tenant Structural Repairs', description: 'Tenant responsible for structural repairs. Landlord must maintain structure and habitability.' },
    { pattern: /tenant.*pest.*control/i, severity: 'review', title: 'Tenant Pest Control', description: 'You pay for pest control. In many states, landlord must provide pest-free premises.' },
    { pattern: /no.*heat.*guarantee/i, severity: 'potentially_unlawful', title: 'No Heat Guarantee', description: 'Lack of heating guarantee may violate habitability standards. Heat is required in most states.' },

    // ADDITIONAL: Discriminatory or unreasonable restrictions
    { pattern: /no.*overnight.*guest/i, severity: 'review', title: 'No Overnight Guests', description: 'Complete prohibition on overnight guests may be unreasonable and interfere with quiet enjoyment.' },
    { pattern: /guest.*register/i, severity: 'review', title: 'Guest Registration Required', description: 'Must register all guests. This may be overly invasive depending on requirements.' },
    { pattern: /service.*animal.*deposit/i, severity: 'potentially_unlawful', title: 'Service Animal Deposit/Fee', description: 'Charging deposits or fees for service animals violates Fair Housing Act. This is illegal.' },
    { pattern: /emotional.*support.*animal.*fee/i, severity: 'potentially_unlawful', title: 'ESA Fees', description: 'Fees for emotional support animals may violate Fair Housing Act if you have proper documentation.' },

    // ADDITIONAL: Utilities and services
    { pattern: /utilities.*flat.*fee/i, severity: 'review', title: 'Flat Utility Fee', description: 'Fixed utility charges regardless of usage. Verify this is fair and not inflated.' },
    { pattern: /submetered.*utilities/i, severity: 'info', title: 'Submetered Utilities', description: 'You pay based on individual meter readings. Ensure charges match actual usage and rates are reasonable.' },
    { pattern: /internet.*required/i, severity: 'review', title: 'Required Internet Service', description: 'Must use landlord\'s internet provider. Check if pricing is competitive and service is adequate.' },

    // ADDITIONAL: Legal process concerns
    { pattern: /mandatory.*arbitration/i, severity: 'review', title: 'Mandatory Arbitration', description: 'You waive right to sue in court. Disputes go to arbitration, which may favor landlords.' },
    { pattern: /class.*action.*waiver/i, severity: 'review', title: 'Class Action Waiver', description: 'You cannot join class action lawsuits. This limits your legal options.' },
    { pattern: /jury.*trial.*waiver/i, severity: 'review', title: 'Jury Trial Waiver', description: 'You waive right to jury trial. Legal disputes will be decided by a judge only.' }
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
