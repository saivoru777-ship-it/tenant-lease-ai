# Extension Icons Needed

The extension needs these icon files in this directory:

- `icon-16.png` (16x16 pixels)
- `icon-48.png` (48x48 pixels)
- `icon-128.png` (128x128 pixels)

## Quick Fix: Create Icons

### Option 1: Use Emoji as Icon (Fastest!)

Visit https://favicon.io/emoji-favicons/house/ and download the house emoji icons, then:

1. Download the ZIP
2. Extract and rename:
   - `favicon-16x16.png` → `icon-16.png`
   - `android-chrome-192x192.png` → resize to 48x48 → `icon-48.png`
   - `android-chrome-512x512.png` → resize to 128x128 → `icon-128.png`
3. Copy all 3 files to this folder

### Option 2: Create Simple Placeholder (30 seconds)

Use any image editor or online tool:
1. Go to https://www.canva.com or Figma
2. Create 3 squares: 16x16, 48x48, 128x128
3. Add house emoji 🏠 or text "TLA"
4. Export as PNG
5. Save in this folder

### Option 3: Use ImageMagick (if installed)

```bash
# Create a simple colored square with text
convert -size 128x128 xc:#667eea -pointsize 60 -fill white -gravity center \
  -annotate +0+0 "🏠" icon-128.png

convert icon-128.png -resize 48x48 icon-48.png
convert icon-128.png -resize 16x16 icon-16.png
```

## Temporary Fix (Load Extension Now)

For now, I'll create a simple SVG that Chrome can use as a fallback.

After you create the icons, just reload the extension:
1. Go to chrome://extensions/
2. Click the refresh icon under "Tenant Lease AI"
3. Done!
