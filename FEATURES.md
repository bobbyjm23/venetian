# New Features Guide

## Feature Toggles

The extension now includes individual toggle switches for each accessibility feature. You can enable or disable specific features based on your needs:

### Available Toggles

1. **Semantic HTML5 elements** - Converts generic divs to semantic elements (nav, main, article, etc.)
2. **ARIA labels and roles** - Adds ARIA attributes for screen readers
3. **Proper heading hierarchy** - Ensures correct h1-h6 structure
4. **Image alt text generation** - Generates descriptive alt text for images
5. **Form label associations** - Links form labels with inputs
6. **Landmark regions** - Adds navigation landmarks
7. **Keyboard navigation support** - Ensures keyboard accessibility

### How to Use

1. Click the extension icon
2. Scroll to "Accessibility Features" section
3. Toggle individual features on/off
4. Changes apply immediately (page will re-analyze if needed)

## Text Highlight & Word Reader

A powerful feature for low vision users that eliminates the need to move eyes around the page.

### How It Works

1. **Enable the feature** in the extension popup (under "Visual Accessibility Features")
2. **Hold Shift** and **hover** over any text element on the page
3. The text will be highlighted with a blue overlay
4. **Click** on the highlighted text to open the word reader
5. The text will display **one word at a time** in a large, centered modal

### Word Reader Controls

- **Pause/Resume** - Pause or resume the reading
- **Close (ESC)** - Close the reader modal
- **Click outside** - Click anywhere outside the word to close

### Customization

Adjust settings in the extension popup:

- **Reading Speed**: 50-500 words per minute (default: 200 WPM)
- **Font Size**: 24-120 pixels (default: 48px)

### Tips

- Works on any text element: paragraphs, headings, list items, etc.
- The reader cycles through all words in the selected element
- Press ESC at any time to close
- Settings are saved automatically

## High Contrast Mode

A high contrast mode that overrides page CSS to provide maximum contrast for low vision users.

### How to Enable

1. Click the extension icon
2. Under "Visual Accessibility Features"
3. Toggle "High Contrast Mode" ON

### What It Does

- **Background**: Black (#000)
- **Text**: White (#FFF)
- **Links**: Yellow (#FFFF00) - changes to cyan on hover
- **Buttons**: Black background with white border, inverts on hover
- **Form inputs**: Black background with white border
- **Images**: Enhanced contrast with opacity adjustment
- **Selection**: Yellow background with black text

### Benefits

- Maximum contrast for readability
- Consistent appearance across all websites
- Reduces eye strain for low vision users
- Works on any website regardless of original design

## Technical Details

### Feature Persistence

- All feature toggles are saved automatically
- Settings persist across browser sessions
- Changes apply immediately without page reload (for visual features)
- AI features require page re-analysis when toggled

### Performance

- Text highlighting has minimal performance impact
- Word reader uses efficient text processing
- High contrast mode uses CSS overrides (fast)
- Feature toggles reduce AI processing when disabled

### Compatibility

- Works on all websites
- Respects existing page functionality
- No conflicts with other extensions
- Keyboard shortcuts don't interfere with page shortcuts

## Troubleshooting

### Text Highlighting Not Working

- Ensure "Text Highlight & Word Reader" is enabled in popup
- Make sure you're holding Shift while hovering
- Try hovering over different text elements
- Check browser console for errors (F12)

### Word Reader Issues

- Adjust reading speed if words change too fast/slow
- Increase font size if text is too small
- Close and reopen if reader gets stuck
- Refresh page if modal doesn't appear

### High Contrast Mode

- Some complex sites may have minor styling issues
- Images may appear darker (intentional for contrast)
- Form styling may look different (intentional)
- Disable if it causes problems on specific sites

### Feature Toggles Not Working

- Refresh the page after toggling AI features
- Check that extension is enabled (main toggle)
- Verify API key is configured for AI features
- Check browser console for errors

## Best Practices

1. **Start with all features enabled** - Then disable what you don't need
2. **Test on different sites** - Features work better on some sites than others
3. **Adjust word reader settings** - Find your optimal speed and size
4. **Use high contrast selectively** - Enable only when needed
5. **Combine features** - Use multiple features together for best results

---

For more information, see the main README.md file.

