# 🏠 Tenant Lease AI

**AI-powered Chrome extension that helps renters understand their lease agreements**

[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Published-success?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/lmpdooiklheoifbeipdepajjonidajfl)
[![Version](https://img.shields.io/badge/version-1.0.2-blue.svg)](#)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

> Understand your lease with AI. Get instant analysis, red flags, and answers backed by local tenant laws.

[Installation](#-installation) • [Features](#-features) • [How It Works](#-how-it-works) • [Tech Stack](#️-tech-stack) • [**Complete Skills Portfolio →**](SKILLS.md)

---

## 📋 Overview

Tenant Lease AI analyzes rental lease agreements using AI to help tenants identify unfair terms, understand complex legal language, and make informed decisions.

**Perfect for:**
- 🎓 First-time renters & students
- 📝 Anyone reviewing a new lease
- 🚩 Renters concerned about unfair terms
- 💰 Comparing multiple lease offers

---

## ✨ Features

### 🤖 **AI-Powered Analysis**
- Powered by OpenAI GPT-4o-mini
- Analyzes **24 different clause types**
- Detects **68+ red flag patterns**
- Provides educational guidance (not legal advice)

### 📄 **Smart Document Processing**
- **PDF Text Extraction** with PDF.js for digital PDFs
- **OCR Support** using Tesseract.js for scanned documents
- Handles multi-page leases (tested up to **70+ pages**)
- Real-time processing status updates

### 🔍 **Comprehensive Clause Detection**

Detects and explains these clause types:
- **Financial:** Rent, Security Deposit, Late Fees, Rent Increases, Pet Deposits
- **Legal:** Attorney Fees, Eviction Process, Insurance Requirements
- **Occupancy:** Occupancy Limits, Guest Policy, Smoking Policy
- **Maintenance:** Repair Requests, Maintenance Responsibilities
- **Terms:** Renewal, Early Termination, Subletting, Default
- **Amenities:** Parking, Utilities, Pet Policies

### 🚩 **Red Flag Detection**

Automatically identifies **68+ concerning patterns** including:
- ⚠️ **Potentially Unlawful:** Non-refundable deposits, waiver of habitability rights
- 🔴 **High Risk:** Excessive late fees, unrestricted landlord entry
- 🟡 **Review Needed:** One-sided attorney fees, high security deposits
- ℹ️ **Informational:** Standard clauses worth understanding

### 💬 **Ask Questions**
- Chat with AI about your specific lease
- Get plain-English explanations of legal terms
- Understand your rights as a tenant

### 🔒 **Privacy-First**
- Uses **your own OpenAI API key**
- All data stored **locally in browser**
- No external servers (except OpenAI API)
- Full privacy policy compliance

---

## 🚀 Installation

### From Chrome Web Store
1. Visit the [Chrome Web Store listing](https://chromewebstore.google.com/detail/lmpdooiklheoifbeipdepajjonidajfl)
2. Click "Add to Chrome"
3. Configure your OpenAI API key in Settings
4. Start analyzing leases!

### Manual Installation (Development)
```bash
# 1. Clone the repository
git clone https://github.com/saivoru777-ship-it/tenant-lease-ai.git
cd tenant-lease-ai

# 2. Get an OpenAI API key from https://platform.openai.com/api-keys

# 3. Load extension in Chrome
# - Open chrome://extensions
# - Enable "Developer mode"
# - Click "Load unpacked"
# - Select the 'extension' folder

# 4. Configure settings
# - Click extension icon → Settings (⚙️)
# - Enter your OpenAI API key
# - Save
```

---

## 💡 Usage

### Quick Start
1. **Click the extension icon** in Chrome toolbar
2. **Upload your lease PDF** (drag & drop or browse)
3. **Wait 10-30 seconds** for analysis
4. **View results** - summary, clauses, red flags
5. **Click "View Full Analysis"** for detailed breakdown

### Advanced Features

**Compare Multiple Leases:**
- Analyze multiple lease options
- View history of previous analyses
- Compare terms side-by-side

**Ask Questions:**
- Open side panel → Q&A tab
- Ask specific questions about your lease
- Get AI-powered answers with citations

**OCR for Scanned PDFs:**
- Automatically detects scanned/image-based PDFs
- Processes with Tesseract.js OCR
- Handles most scanned documents

---

## 🛠️ Tech Stack

### Core Technologies
- **JavaScript (ES6+)** - Extension logic
- **HTML5 & CSS3** - User interface
- **Chrome Extension APIs** - Storage, Side Panel, Runtime

### AI & Processing
- **OpenAI API** - GPT-4o-mini for lease analysis
- **PDF.js v3.11.174** - PDF text extraction
- **Tesseract.js v4.x** - OCR for scanned documents

### Data & Storage
- **JSON** - Tenant law database (10 U.S. states)
- **Chrome Storage API** - Local data persistence
- **Regex** - 68+ patterns for red flag detection

---

## 📁 Project Structure

```
tenant-lease-ai/
├── extension/
│   ├── manifest.json           # Extension configuration
│   ├── background.js           # Service worker (3,600+ lines)
│   ├── popup/
│   │   ├── popup.html          # Extension popup UI
│   │   ├── popup.js            # Popup logic
│   │   └── popup-new.css       # Styles
│   ├── sidepanel/
│   │   ├── sidepanel.html      # Full analysis view
│   │   ├── sidepanel.js        # Analysis display logic
│   │   └── sidepanel.css       # Styles
│   ├── settings.html           # Settings page
│   ├── settings.js             # Settings logic
│   ├── data/statutes/          # Tenant law database
│   │   ├── California.json     # 10 U.S. states
│   │   ├── NewYork.json
│   │   └── ...
│   ├── lib/
│   │   ├── pdf.min.js          # PDF.js library (313KB)
│   │   ├── pdf.worker.min.js   # PDF.js worker (1MB)
│   │   └── tesseract.min.js    # Tesseract OCR (65KB)
│   └── icons/
└── README.md
```

---

## 🎯 How It Works

### 1. PDF Text Extraction
```javascript
// Uses PDF.js for proper PDF parsing
const pdf = await pdfjsLib.getDocument({ data: uint8Array }).promise;
const page = await pdf.getPage(pageNum);
const textContent = await page.getTextContent();
```

### 2. OCR Fallback
```javascript
// Auto-detects scanned PDFs and runs OCR
if (extractedText.length < 500) {
  return await extractWithOCR(uint8Array, pdf);
}
```

### 3. AI Analysis
```javascript
// Sends to OpenAI with structured prompt
const response = await fetch('https://api.openai.com/v1/chat/completions', {
  method: 'POST',
  body: JSON.stringify({
    model: 'gpt-4o-mini',
    response_format: { type: 'json_object' },
    messages: [{ role: 'user', content: analysisPrompt }]
  })
});
```

### 4. Red Flag Detection
```javascript
// 68+ regex patterns detect concerning clauses
const redFlagPatterns = [
  { pattern: /non-?refundable\s+deposit/i, severity: 'potentially_unlawful' },
  { pattern: /waive.*habitability/i, severity: 'potentially_unlawful' },
  // ... 66 more patterns
];
```

---

## 🌍 Supported Jurisdictions

Includes tenant protection laws for **10 U.S. states:**
- 🌴 California
- 🗽 New York
- 🤠 Texas
- 🌁 Massachusetts
- 🏔️ Colorado
- ☀️ Florida
- 🏙️ Illinois
- 🏀 Indiana
- 🔔 Pennsylvania
- 🌲 Washington

*More states being added regularly*

---

## 📊 Performance

- ⚡ **Analysis Time:** 10-30 seconds
- 📄 **Max PDF Size:** 20MB
- 📑 **Max Pages Tested:** 71 pages
- 🔍 **Clause Detection:** 24 types
- 🚩 **Red Flag Patterns:** 68+
- 💾 **Storage:** ~500KB per analyzed lease

---

## 🔐 Privacy & Security

### What We Collect
**Nothing.** All data stays on your device.

### What Gets Sent to OpenAI
- Lease text content (using YOUR API key)
- Processed per OpenAI's privacy policy

### What's Stored Locally
- Your OpenAI API key (encrypted by Chrome)
- Lease analysis results
- Settings

### Data Control
- Uninstall extension = all data deleted
- You control your OpenAI API key

[Full Privacy Policy](PRIVACY_POLICY.md)

---

## 🚧 Known Limitations

- ⚠️ **Not Legal Advice** - Educational purposes only
- 🌎 **U.S. Only** - Currently 10 states supported
- 🔑 **Requires API Key** - User provides OpenAI key (~$0.01-0.05/analysis)
- 📄 **PDF Only** - Does not support Word docs
- 🎯 **AI Accuracy** - Always consult a lawyer for important decisions

---

## 🛣️ Roadmap

### Near Term
- [ ] Add 10 more U.S. states
- [ ] Improve OCR accuracy
- [ ] Add clause export (PDF/Word)
- [ ] Spanish language support

### Future
- [ ] Chrome Built-in AI integration
- [ ] Mobile version
- [ ] Lease negotiation tips
- [ ] Community red flag database

---

## 🤝 Contributing

Contributions welcome! Ways to help:

1. **Report Bugs:** Open an issue
2. **Add Tenant Laws:** Submit PRs with new state statutes
3. **Improve Detection:** Suggest new red flag patterns
4. **Translate:** Help add language support

---

## 📜 License

MIT License - see [LICENSE](LICENSE) file

---

## 🙏 Acknowledgments

- **PDF.js** - Mozilla Foundation
- **Tesseract.js** - Naptha
- **OpenAI** - GPT-4o-mini API
- **Chrome Extension Team** - Documentation

---

## 👨‍💻 About the Developer

**Pretham Voruganti** - Purdue University | Cybersecurity Major

This project showcases skills in:
- 🤖 **AI Integration** - OpenAI API, prompt engineering, NLP
- 🔧 **Chrome Extension Development** - Manifest V3, service workers
- 📄 **Document Processing** - PDF.js extraction, Tesseract.js OCR
- 🎨 **Full-Stack Development** - JavaScript, HTML/CSS, React
- 🔒 **Security & Privacy** - Privacy-first architecture, data protection

**[View Complete Skills Portfolio →](SKILLS.md)**

Includes expertise in: Python, Java, AWS Cloud, Docker/Kubernetes, Cybersecurity Tools, Machine Learning, DevOps, and more.

**Certifications:** AWS Cloud Practitioner, AWS AI Practitioner, CompTIA A+, CompTIA Security+

---

## 📧 Contact

**Pretham Voruganti**
- 📧 Email: prethamvoruganti@gmail.com
- 💼 LinkedIn: [linkedin.com/in/yourprofile](#)
- 🐙 GitHub: [@saivoru777-ship-it](https://github.com/saivoru777-ship-it)

**Support:**
- 🐛 Issues: [GitHub Issues](../../issues)
- ⭐ Star this repo if it helped you!

---

## ⚖️ Legal Disclaimer

**This tool provides educational information only and is NOT legal advice.**

For specific legal questions, please consult a licensed attorney. The developers assume no liability for decisions made based on this tool's analysis.

---

<p align="center">Made with ❤️ for tenants everywhere</p>
<p align="center"><sub>Built by a college student tired of unfair leases</sub></p>
