# AI Accessibility Enhancer - Chrome Extension

A Chrome extension that automatically enhances web pages with AI-powered accessibility improvements to meet WCAG 2.1 Level AA standards and optimize for screen readers.

## Features

- **Automatic Page Analysis**: Uses OpenAI's GPT-4 to analyze web page structure and content
- **In-Place Transformation**: Modifies pages directly to improve accessibility without breaking functionality
- **WCAG 2.1 AA Compliance**: Implements semantic HTML, ARIA labels, proper heading hierarchy, and more
- **Screen Reader Optimization**: Ensures optimal navigation for assistive technologies
- **Dynamic Content Monitoring**: Automatically re-analyzes pages when content changes
- **Real-time Enhancement**: Works automatically on page load

## Installation

1. Clone or download this repository
2. **Create icon files** (see `ICONS.md` for details):
   - `icon16.png` (16x16 pixels)
   - `icon48.png` (48x48 pixels)
   - `icon128.png` (128x128 pixels)
3. Open Chrome and navigate to `chrome://extensions/`
4. Enable "Developer mode" (toggle in top right)
5. Click "Load unpacked"
6. Select the extension directory

## Setup

### 1. Get OpenAI API Key

1. Visit [OpenAI API Keys](https://platform.openai.com/api-keys)
2. Sign in or create an account
3. Create a new API key
4. Copy the key (starts with `sk-`)

### 2. Configure Extension

1. Click the extension icon in Chrome toolbar
2. Paste your OpenAI API key in the "API Key" field
3. Click "Save API Key"
4. Ensure "Extension Enabled" toggle is on

## Usage

Once configured, the extension works automatically:

1. Navigate to any webpage
2. The extension automatically analyzes and enhances the page
3. Improvements are applied in-place without page reload
4. Dynamic content is monitored and re-analyzed as needed

### Manual Control

- **Enable/Disable**: Use the toggle in the extension popup
- **Status**: Check the status message in the popup for current state

## What Gets Enhanced

The extension applies the following accessibility improvements:

### Semantic HTML
- Converts generic `div` elements to semantic HTML5 elements (`nav`, `main`, `article`, `section`, `header`, `footer`, `aside`)
- Ensures proper document structure

### ARIA Labels & Roles
- Adds descriptive ARIA labels to interactive elements
- Assigns appropriate ARIA roles
- Adds ARIA properties for better screen reader support

### Heading Hierarchy
- Ensures proper heading structure (h1 → h2 → h3, etc.)
- Fixes skipped heading levels
- Adds headings where structure is missing

### Images
- Generates descriptive alt text for images
- Ensures all images have alt attributes

### Forms
- Associates labels with form inputs
- Adds required field indicators
- Improves form navigation

### Navigation
- Adds skip links for keyboard navigation
- Creates landmark regions (navigation, main, complementary, etc.)
- Improves keyboard focus management

### Keyboard Support
- Ensures all interactive elements are keyboard accessible
- Adds proper tabindex values
- Maintains focus indicators

## Technical Details

### Architecture

- **manifest.json**: Extension configuration and permissions
- **background.js**: Service worker handling OpenAI API calls
- **content.js**: Content script that analyzes and transforms pages
- **popup.html/js**: Settings UI for API key and controls
- **styles.css**: Popup styling

### API Usage

- Uses OpenAI GPT-4 Turbo for analysis
- Implements rate limiting to avoid API limits
- Includes retry logic for failed requests
- Caches results where possible

### Performance

- Analyzes visible content first
- Debounces re-analysis for dynamic content (2 second delay)
- Preserves existing functionality and event listeners
- Minimal performance impact

## Privacy & Security

- API key is stored locally in Chrome's storage (never transmitted except to OpenAI)
- Page content is sent to OpenAI for analysis (see OpenAI's privacy policy)
- No data is collected or stored by the extension itself
- All processing happens locally in your browser

## Limitations

- Requires OpenAI API key and associated costs
- May not work perfectly on all websites (especially complex SPAs)
- Some transformations may affect page styling
- Rate limits apply based on your OpenAI plan

## Troubleshooting

### Extension Not Working

1. Check that API key is configured correctly
2. Verify extension is enabled in popup
3. Check browser console for errors (F12)
4. Ensure you have OpenAI API credits

### API Errors

- Verify API key is valid
- Check OpenAI account for rate limits or billing issues
- Review error messages in browser console

### Page Not Transforming

- Some pages may have restrictions that prevent modification
- Try refreshing the page
- Check if page uses Content Security Policy that blocks modifications

## Development

### File Structure

```
.
├── manifest.json       # Extension manifest
├── background.js       # Service worker
├── content.js         # Content script
├── popup.html         # Settings UI
├── popup.js           # Popup logic
├── styles.css         # Popup styles
└── README.md          # This file
```

### Building

No build process required. Extension works directly from source files.

### Testing

1. Load extension in developer mode
2. Test on various websites
3. Use browser DevTools to inspect changes
4. Test with screen readers (NVDA, JAWS, VoiceOver)

## License

This project is provided as-is for accessibility improvement purposes.

## Contributing

Contributions welcome! Please ensure any changes maintain accessibility standards and don't break existing functionality.

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review browser console for errors
3. Verify OpenAI API status

---

**Note**: This extension requires an active OpenAI API key and will incur API usage costs based on OpenAI's pricing. Monitor your usage to avoid unexpected charges.

