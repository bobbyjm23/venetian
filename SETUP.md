# Setup Guide - AI Accessibility Enhancer

Follow these steps to get your Chrome extension up and running.

## Step 1: Generate Icon Files

1. Open `generate-icons.html` in your web browser
2. Click "Generate All Icons"
3. Right-click each icon and select "Save image as..."
4. Save them in the extension folder with these exact names:
   - `icon16.png`
   - `icon48.png`
   - `icon128.png`

**Alternative:** If you prefer, you can create your own icons using any image editor. They should be 16x16, 48x48, and 128x128 pixels respectively.

## Step 2: Get OpenAI API Key

1. Go to [OpenAI Platform](https://platform.openai.com/api-keys)
2. Sign in or create an account
3. Click "Create new secret key"
4. Give it a name (e.g., "Chrome Extension")
5. **Copy the key immediately** (you won't be able to see it again)
6. The key will look like: `sk-proj-...`

**Important:** 
- You'll need a paid OpenAI account or credits
- Monitor your usage to avoid unexpected charges
- The extension uses GPT-4 Turbo which has usage costs

## Step 3: Load Extension in Chrome

1. Open Google Chrome
2. Navigate to `chrome://extensions/`
3. Enable **Developer mode** (toggle in top-right corner)
4. Click **"Load unpacked"** button
5. Select the extension folder (`venetian2.0` or wherever you saved it)
6. The extension should now appear in your extensions list

## Step 4: Configure the Extension

1. Click the extension icon in Chrome's toolbar (you may need to pin it first)
   - If you don't see it, click the puzzle piece icon and find "AI Accessibility Enhancer"
2. In the popup:
   - Paste your OpenAI API key in the "API Key" field
   - Click "Save API Key"
   - Ensure "Extension Enabled" toggle is ON (should be on by default)
3. You should see a green success message

## Step 5: Test the Extension

1. Navigate to any website (try a simple one first, like a news site)
2. Open Chrome DevTools (F12) and check the Console tab
3. You should see: "Accessibility enhancements applied successfully"
4. The page should be automatically enhanced with accessibility improvements

### Testing Tips

- **Check Console**: Look for any error messages
- **Inspect Elements**: Use DevTools to see ARIA labels and semantic HTML changes
- **Test with Screen Reader**: If you have access, test with NVDA, JAWS, or VoiceOver
- **Check Network Tab**: Verify API calls are being made (should see requests to `api.openai.com`)

## Troubleshooting

### Extension Not Loading
- Make sure all files are in the same folder
- Check that icon files exist and are named correctly
- Look for errors in `chrome://extensions/` page

### API Key Errors
- Verify the key starts with `sk-`
- Check your OpenAI account has credits
- Look at browser console for specific error messages
- Try regenerating the API key

### Page Not Transforming
- Check extension is enabled in popup
- Verify API key is saved correctly
- Look at browser console (F12) for errors
- Some sites may block content script modifications

### Rate Limiting
- The extension includes rate limiting (2 seconds between requests)
- If you hit OpenAI rate limits, wait a few minutes
- Consider upgrading your OpenAI plan if needed

## Next Steps

Once everything is working:

1. **Test on various sites** to see how it performs
2. **Monitor API usage** in your OpenAI dashboard
3. **Adjust settings** as needed in the extension popup
4. **Report issues** if you encounter problems

## Cost Estimation

- GPT-4 Turbo pricing: ~$0.01-0.03 per page analysis (varies by page size)
- A typical browsing session might analyze 5-10 pages = $0.05-0.30
- Monitor your usage in OpenAI dashboard

## Security Notes

- Your API key is stored locally in Chrome (never sent anywhere except OpenAI)
- Page content is sent to OpenAI for analysis (review OpenAI's privacy policy)
- No data is collected by the extension itself

---

**Need Help?** Check the main `README.md` for more detailed information.

