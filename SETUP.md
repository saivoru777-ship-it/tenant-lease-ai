# 🚀 Setup Guide - Tenant Lease AI

**Get up and running in 5 minutes!**

---

## Prerequisites

- Chrome browser (version 88+)
- OpenAI API key ([get one here](https://platform.openai.com/api-keys))
- Basic familiarity with Chrome extensions

---

## Quick Start

### 1. Get the Code

```bash
# Clone or download the repository
cd tenant-lease-ai
```

### 2. Load Extension in Chrome

1. Open Chrome and go to `chrome://extensions/`
2. Enable **"Developer mode"** (toggle in top-right)
3. Click **"Load unpacked"**
4. Select the `extension/` folder from this project
5. You should see the 🏠 icon appear in your extensions toolbar!

### 3. Add Your OpenAI API Key

1. Click the 🏠 extension icon
2. Click "⚙️ Settings" at the bottom
3. Enter your OpenAI API key
4. Click "Save"

**Don't have an API key?**
- Visit [OpenAI Platform](https://platform.openai.com/api-keys)
- Create account (free)
- Generate new API key
- Cost: ~$0.10-0.25 per lease analysis

### 4. Try It Out!

1. Click the extension icon
2. Upload a sample lease PDF
3. Wait ~15 seconds for analysis
4. View results in the side panel

---

## Project Structure

```
extension/
├── manifest.json          # Extension configuration
├── popup/                 # Main popup UI
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── sidepanel/             # Full analysis view
│   ├── sidepanel.html
│   ├── sidepanel.css
│   └── sidepanel.js
├── background.js          # Service worker (AI logic)
└── data/
    └── statutes/          # 10 state tenant laws
        ├── Indiana.json
        ├── California.json
        ├── NewYork.json
        └── ... (7 more)
```

---

## Features Overview

### What It Does:

1. **Upload PDF** - Drag-and-drop or browse to select
2. **Extract Text** - Client-side PDF parsing (no server!)
3. **Detect State** - AI identifies jurisdiction from lease
4. **Load Laws** - Pulls relevant tenant statutes
5. **Analyze** - GPT-4 extracts clauses, dates, red flags
6. **Display** - Beautiful side panel with tabs
7. **Q&A** - Ask questions about your lease
8. **Export** - Download analysis as text/JSON

### Privacy:

- ✅ Everything runs in your browser
- ✅ No data sent to our servers (we don't have any!)
- ✅ Your API key stored locally only
- ✅ Results cached in Chrome storage (your device only)

---

## Customization

### Add More States

1. Create `extension/data/statutes/YourState.json`
2. Follow this template:

```json
{
  "state": "YourState",
  "code": "XX",
  "last_updated": "2025-01-15",
  "sections": [
    {
      "citation": "Statute Code",
      "title": "Title",
      "summary": "Brief summary",
      "category": "entry|deposits|habitability|retaliation"
    }
  ]
}
```

3. Reload extension

### Adjust AI Prompts

Edit `extension/background.js` → `buildAnalysisPrompt()` function

### Change UI Colors

Edit CSS files in `popup/` and `sidepanel/` folders

---

## Troubleshooting

### Extension Won't Load

- Make sure you selected the `extension/` folder, not the root
- Check `chrome://extensions/` for error messages
- Ensure manifest.json exists in selected folder

### PDF Won't Upload

- Check file is actually a PDF (not image or Word doc)
- Max size: 10MB recommended
- Ensure file isn't password-protected

### "API Key Not Configured" Error

- Click extension → Settings → Add API key
- Make sure you clicked "Save"
- Try reloading extension

### Analysis Fails

- Check your OpenAI API key is valid
- Ensure you have API credits (check OpenAI dashboard)
- Try a different PDF
- Check browser console (F12) for errors

### State Not Detected

- Extension looks for patterns like "State of California"
- If detection fails, you can manually select state in settings
- Consider improving the `detectJurisdiction()` function

---

## Development

### Testing Locally

```bash
# Make changes to code
# Then in Chrome:
# 1. Go to chrome://extensions/
# 2. Click reload icon under "Tenant Lease AI"
# 3. Test your changes
```

### Adding PDF.js Library

The extension needs PDF.js for text extraction:

```bash
cd extension/lib
# Download PDF.js from https://mozilla.github.io/pdf.js/getting_started/
# Or use CDN (less reliable for extensions)
```

### Debugging

1. **Popup**: Right-click extension icon → "Inspect popup"
2. **Background**: Go to `chrome://extensions/` → Click "Inspect views: service worker"
3. **Side Panel**: Open side panel, then F12 to inspect

---

## Deployment

### Publish to Chrome Web Store

1. **Prepare:**
   - Zip the `extension/` folder
   - Create 5 screenshots (1280x800 or 640x400)
   - Write description (132 chars max for short)
   - Create 128x128 icon for store listing

2. **Submit:**
   - Go to [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
   - Pay $5 one-time developer fee
   - Upload zip
   - Fill out listing details
   - Submit for review (2-3 days)

3. **Update:**
   - Increment version in manifest.json
   - Re-zip and upload
   - Changes go live after review

### Deploy Landing Page

```bash
cd landing-page

# Option 1: Vercel
vercel deploy

# Option 2: Netlify
netlify deploy --prod

# Option 3: GitHub Pages
# Just push index.html to gh-pages branch
```

---

## Costs

| Item | Cost |
|------|------|
| Development | Free |
| Chrome Web Store Fee | $5 one-time |
| Hosting (landing) | Free (Vercel/Netlify) |
| OpenAI API per lease | $0.10-0.25 |

**Tips to reduce API costs:**
- Use GPT-4 Turbo (cheaper than GPT-4)
- Limit context length (truncate very long leases)
- Cache results (already implemented!)
- Consider fine-tuned GPT-3.5 for production

---

## Next Steps

1. ✅ Load extension in Chrome
2. ✅ Add your API key
3. ✅ Test with a sample lease
4. 📝 Customize for your use case
5. 🚀 Deploy to Chrome Web Store
6. 🌐 Host landing page
7. 📣 Share with friends/tenants!

---

## Support

- **Issues:** [GitHub Issues](https://github.com/saivoru777-ship-it/tenant-lease-ai/issues)
- **Questions:** See [README.md](./README.md)
- **Contributing:** Pull requests welcome!

---

**Built with ❤️ for tenants everywhere**
