# 🚢 Deployment Guide

**Ship your Tenant Lease AI extension to the world!**

---

## Table of Contents

1. [Chrome Web Store Deployment](#chrome-web-store)
2. [Landing Page Deployment](#landing-page)
3. [Post-Launch Checklist](#post-launch)
4. [Maintenance & Updates](#maintenance)

---

## Chrome Web Store

### Preparation (Before Submission)

#### 1. Finalize Extension

- [ ] Test thoroughly with 10+ different leases
- [ ] Verify all 10 state statute packs load correctly
- [ ] Test on different screen sizes
- [ ] Ensure no console errors
- [ ] Update version in `manifest.json` to `1.0.0`

#### 2. Create Assets

**Icon (Required)**
- 128x128 px PNG (store listing)
- 48x48 px PNG (extension management)
- 16x16 px PNG (favicon)
- Tool: [Figma](https://figma.com) or [Canva](https://canva.com)

**Screenshots (5 required, 1280x800 or 640x400)**
1. Upload screen
2. Analysis summary view
3. Red flags tab
4. Q&A chat interface
5. Export options

**Promotional Images (Optional but recommended)**
- Small tile: 440x280
- Marquee: 1400x560

#### 3. Write Copy

**Short Description (132 chars max):**
> Free AI tool that analyzes your lease, detects red flags, and answers questions using local tenant laws.

**Detailed Description (16,000 chars max):**
```
🏠 Tenant Lease AI - Understand Your Lease

A free, privacy-first Chrome extension that helps renters understand their leases using AI.

✨ FEATURES:
• Upload any lease PDF
• AI-powered analysis with GPT-4
• 50-state tenant law database
• Red flag detection (illegal clauses)
• Ask questions about your lease
• Export analysis as text/PDF
• 100% private - no data collection

🔒 PRIVACY:
• No servers - everything runs locally
• Your lease never leaves your device
• No accounts, no tracking
• Bring your own OpenAI API key

⚖️ TENANT RIGHTS:
Built-in statutes for all 50 states covering:
• Entry notice requirements
• Security deposit limits
• Habitability standards
• Late fee caps
• Retaliation protections

📝 HOW IT WORKS:
1. Install extension
2. Add your OpenAI API key (optional)
3. Upload lease PDF
4. Get instant analysis in 15 seconds
5. Ask questions, view red flags, export results

💰 COSTS:
• Extension: FREE
• API usage: ~$0.10-0.25 per lease (bring your own key)

⚠️ DISCLAIMER:
This tool provides educational guidance only, not legal advice. Consult a licensed attorney for specific legal questions.

🙏 MADE FOR TENANTS:
Built with ❤️ to empower renters everywhere. Open source on GitHub.
```

### Submission Process

#### 1. Create Developer Account

- Go to [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
- Sign in with Google account
- Pay $5 one-time developer fee
- Agree to terms

#### 2. Package Extension

```bash
cd tenant-lease-ai/extension
zip -r ../tenant-lease-ai-v1.0.0.zip * -x "*.DS_Store" -x "*__MACOSX*"
```

Or use GUI:
- Select all files in `extension/` folder
- Right-click → Compress
- Rename to `tenant-lease-ai-v1.0.0.zip`

#### 3. Upload & Configure

1. Click "New Item" in dashboard
2. Upload ZIP file
3. Fill out listing:
   - **Store Listing Tab:**
     - Detailed description (see above)
     - Screenshots (5 images)
     - Icon (128x128)
     - Promotional images (optional)
     - Category: "Productivity"
     - Language: English (add more later)

   - **Privacy Tab:**
     - Check "This item does NOT use remote code"
     - Privacy policy URL: Link to your site/GitHub
     - Permissions justification:
       - `storage`: "Store user settings and analysis results locally"
       - `sidePanel`: "Display full lease analysis in side panel"
       - OpenAI API: "Process lease text with AI (user provides own key)"

   - **Pricing & Distribution:**
     - Free
     - All regions (or select specific countries)

4. **Submit for Review**
   - Click "Submit for Review"
   - Review typically takes 2-3 business days
   - You'll receive email when published

### Review Process

**Common Rejection Reasons:**
- Missing privacy policy
- Unclear permission justifications
- Misleading screenshots
- Keyword stuffing in description
- Requires payment (we're free!)

**If Rejected:**
- Read rejection email carefully
- Fix issues
- Re-submit (usually faster 2nd time)

---

## Landing Page

### Option 1: Vercel (Recommended)

```bash
cd tenant-lease-ai/landing-page

# Install Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy
vercel

# Assign custom domain (optional)
vercel --prod
```

**Custom Domain:**
1. Go to Vercel dashboard
2. Add domain (e.g., tenantleaseai.com)
3. Update DNS records as instructed
4. SSL automatically configured

### Option 2: Netlify

```bash
cd landing-page

# Install Netlify CLI
npm i -g netlify-cli

# Login
netlify login

# Deploy
netlify deploy --prod

# Or use drag-and-drop on netlify.com
```

### Option 3: GitHub Pages

```bash
# 1. Create gh-pages branch
git checkout -b gh-pages

# 2. Copy landing page to root
cp landing-page/index.html ./index.html

# 3. Push
git add index.html
git commit -m "Deploy landing page"
git push origin gh-pages

# 4. Enable in repo settings
# Settings → Pages → Source: gh-pages branch
```

**Your site will be at:**
`https://saivoru777-ship-it.github.io/tenant-lease-ai/`

### Update Landing Page

After extension is published, update `index.html`:

```html
<!-- Replace this: -->
<a href="https://chrome.google.com/webstore">
  Add to Chrome - It's Free
</a>

<!-- With actual Chrome Web Store URL: -->
<a href="https://chrome.google.com/webstore/detail/your-extension-id">
  Add to Chrome - It's Free
</a>
```

---

## Post-Launch

### Day 1 Checklist

- [ ] Test installation from Chrome Web Store
- [ ] Share on social media
- [ ] Post on Product Hunt
- [ ] Share in relevant subreddits (r/RealEstate, r/legaladvice)
- [ ] Email tech/housing blogs
- [ ] Add to your portfolio

### Marketing Copy

**Tweet:**
> 🏠 Just launched Tenant Lease AI - a free Chrome extension that uses GPT-4 to analyze leases, detect red flags, and answer questions backed by local tenant laws.
>
> 100% private. No accounts. Just upload and get insights in 15 seconds.
>
> [Link]

**Product Hunt:**
> Title: Tenant Lease AI - Understand your lease with AI
>
> Tagline: Free Chrome extension for lease analysis backed by tenant laws
>
> Description: A privacy-first tool that helps renters understand their leases...

### Monitoring

**Chrome Web Store Dashboard:**
- Daily active users
- Installations
- Ratings & reviews
- Crash reports

**User Feedback:**
- Read reviews weekly
- Respond to questions
- Track feature requests

**Analytics (Optional):**
- Add Google Analytics to landing page
- Track: page views, CWS clicks, conversions

---

## Maintenance

### Updating the Extension

1. **Make Changes:**
   - Edit code
   - Test thoroughly
   - Update version in manifest.json (1.0.0 → 1.0.1)

2. **Package:**
   ```bash
   cd extension
   zip -r ../tenant-lease-ai-v1.0.1.zip * -x "*.DS_Store"
   ```

3. **Upload:**
   - Go to Chrome Web Store dashboard
   - Click "Upload Updated Package"
   - Add release notes
   - Submit for review

4. **Auto-Updates:**
   - Chrome auto-updates extensions within 24-48 hours
   - Users don't need to do anything

### Adding More States

1. Create `extension/data/statutes/NewState.json`
2. Follow existing format
3. Test loading
4. Increment version
5. Re-submit

### Bug Fixes

**Critical (security, crashes):**
- Fix immediately
- Release within 24 hours
- Email users if data at risk

**Non-Critical:**
- Batch with next feature release
- Track in GitHub Issues

---

## Costs Over Time

| Period | Estimated Cost |
|--------|----------------|
| One-time | $5 (CWS fee) |
| Monthly | $0-10 (API calls if you proxy) |
| Yearly | $10-50 (domain optional) |

**Revenue Options (if you grow):**
- Donations (Buy Me a Coffee)
- Premium API key (you provide)
- Affiliate links to tenant services
- Sponsorships

---

## Long-Term Roadmap

**v1.1 (1 month):**
- Add 40 more states
- Firefox extension
- City ordinances (SF, NYC)

**v1.2 (3 months):**
- Roommate agreement analysis
- Multi-lease comparison
- Export to PDF with formatting

**v2.0 (6 months):**
- Mobile app (React Native)
- Landlord mode (analyze from landlord POV)
- Community features (share insights)

---

## Getting Help

- **Technical Issues:** [GitHub Issues](https://github.com/saivoru777-ship-it/tenant-lease-ai/issues)
- **Store Listing:** [Chrome Web Store Support](https://support.google.com/chrome_webstore/contact/one_stop_support)
- **General Questions:** [Email](mailto:your@email.com)

---

**You've got this! Ship it! 🚀**
