# Chrome Web Store Submission Guide

## Pre-Submission Checklist

### ✅ Required Files (All Present)
- [x] manifest.json
- [x] Icons (icon16.png, icon48.png, icon128.png)
- [x] All source files (background.js, content.js, popup.html, popup.js, styles.css)
- [x] Privacy Policy (PRIVACY_POLICY.md)

### 📋 Store Listing Requirements

#### 1. Extension Name
**Current:** "AI Accessibility Enhancer"
**Recommendation:** Keep as is, or consider "Accessibility Enhancer" if you want to emphasize it works without AI too

#### 2. Short Description (132 characters max)
**Suggested:**
"Enhance web accessibility with AI-powered improvements, visual aids, and screen reader optimization. WCAG 2.1 AA compliant."

#### 3. Detailed Description (Should include:)
- What the extension does
- Key features
- How to use it
- Requirements (OpenAI API key for AI features - optional)
- Privacy information

**Suggested Description:**
```
AI Accessibility Enhancer automatically improves web page accessibility for users with visual impairments and screen reader users.

KEY FEATURES:
• AI-Powered Accessibility (Optional): Uses OpenAI to enhance pages with semantic HTML, ARIA labels, and proper structure
• Visual Accessibility Tools: Text highlight & word-by-word reader, high contrast mode
• Screen Reader Optimization: WCAG 2.1 AA compliance features
• Customizable: Toggle individual features on/off
• Works Without AI: Visual features work immediately, no API key required

VISUAL FEATURES (No API Key Needed):
• Text Highlight & Word Reader: Hold Shift, hover over text, click to read word-by-word
• High Contrast Mode: Override page styles for maximum contrast
• Adjustable reading speed and text size
• Keyboard shortcuts for quick adjustments

AI FEATURES (Requires OpenAI API Key):
• Semantic HTML5 elements
• ARIA labels and roles
• Proper heading hierarchy
• Image alt text generation
• Form label associations
• Landmark regions
• Keyboard navigation support

PRIVACY:
• All data stored locally in your browser
• API keys never shared (only sent to OpenAI for processing)
• Visual features work entirely offline
• No data collection or tracking

Perfect for users with low vision, screen reader users, and anyone who wants better web accessibility.
```

#### 4. Category
**Recommended:** Accessibility

#### 5. Screenshots Required
You'll need to create:
- **Small promotional tile:** 440x280px
- **Screenshots:** At least 1, up to 5 (1280x800px or 640x400px)
  - Screenshot 1: Popup interface showing features
  - Screenshot 2: Word reader modal in action
  - Screenshot 3: High contrast mode example
  - Screenshot 4: Settings panel

#### 6. Privacy Practices
- ✅ Single purpose: Accessibility enhancement
- ✅ User data: Only stored locally
- ✅ Host permissions: Required for `<all_urls>` (to work on all websites)
- ✅ Third-party services: OpenAI (only when AI mode enabled)

## Submission Steps

### 1. Create Developer Account
1. Go to [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
2. Pay one-time $5 registration fee
3. Complete developer account setup

### 2. Prepare Your Package
1. Create a ZIP file with all extension files:
   ```
   - manifest.json
   - background.js
   - content.js
   - popup.html
   - popup.js
   - styles.css
   - icon16.png
   - icon48.png
   - icon128.png
   ```
2. **Do NOT include:**
   - README.md
   - SETUP.md
   - FEATURES.md
   - generate-icons.html
   - Any documentation files

### 3. Upload to Chrome Web Store
1. Go to Developer Dashboard
2. Click "New Item"
3. Upload your ZIP file
4. Fill in store listing information
5. Upload screenshots
6. Set privacy practices
7. Submit for review

### 4. Store Listing Information

#### Promotional Images
- **Small promotional tile:** 440x280px (required)
- **Marquee promotional tile:** 920x680px (optional but recommended)
- **Screenshots:** 1280x800px or 640x400px

#### Privacy Practices
- **Single purpose:** Yes
- **Host permissions:** Yes (explain: "Required to enhance accessibility on all websites")
- **User data:** "Stored locally, not transmitted"
- **Third-party services:** OpenAI (only when AI features enabled)

#### Permissions Justification
When submitting, you'll need to justify permissions:
- **activeTab:** To access current page for enhancement
- **storage:** To save user preferences and API key locally
- **scripting:** To inject accessibility improvements
- **host_permissions (<all_urls>):** To work on all websites for universal accessibility

## Important Notes

### API Key Handling
- Make it clear in the description that OpenAI API key is OPTIONAL
- Visual features work without any API key
- Users must provide their own OpenAI API key for AI features

### Privacy Policy
- You must host the privacy policy online
- Add the URL to your store listing
- Consider using GitHub Pages or similar free hosting

### Review Process
- Initial review: 1-3 business days
- May require clarification on permissions
- Be prepared to explain why `<all_urls>` is needed

### Post-Submission
- Monitor reviews and ratings
- Respond to user feedback
- Update extension as needed
- Keep privacy policy updated

## Common Rejection Reasons to Avoid

1. **Missing Privacy Policy** - Must be hosted online
2. **Unclear Permission Justification** - Explain why `<all_urls>` is needed
3. **Incomplete Description** - Be clear about what the extension does
4. **Missing Screenshots** - At least 1 required
5. **API Key in Code** - Never hardcode API keys (you're good here!)

## Next Steps

1. ✅ Create privacy policy website/hosting
2. ✅ Take screenshots of the extension
3. ✅ Create promotional images
4. ✅ Prepare store listing description
5. ✅ Create developer account ($5 fee)
6. ✅ Package extension files
7. ✅ Submit for review

Good luck with your submission! 🚀

