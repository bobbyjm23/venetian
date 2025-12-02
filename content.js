// Content script for AI-powered accessibility enhancement

let isEnabled = true;
let isProcessing = false;
let mutationObserver = null;
let processedElements = new WeakSet();
let debounceTimer = null;
const DEBOUNCE_DELAY = 2000; // 2 seconds

// Feature flags
let features = {
  semanticHTML: true,
  aria: true,
  headings: true,
  altText: true,
  formLabels: true,
  landmarks: true,
  keyboardNav: true,
  textHighlight: false,
  highContrast: false
};

// Text highlighting and reader state
let shiftPressed = false;
let highlightedElement = null;
let highlightOverlay = null;
let readerModal = null;
let readerControls = null;
let readerSettings = { speed: 200, fontSize: 48 };
let readerInterval = null;
let readerWords = [];
let readerCurrentIndex = 0;
let readerIsPaused = false;
let readerIsActive = false;

// Initialize extension
(async () => {
  const settings = await chrome.storage.local.get(['enabled', 'features', 'readerSettings']);
  isEnabled = settings.enabled !== false; // Default to enabled
  features = { ...features, ...(settings.features || {}) };
  readerSettings = settings.readerSettings || readerSettings;
  
  if (isEnabled) {
    await analyzeAndTransformPage();
    startMutationObserver();
  }
  
  // Initialize visual features
  initializeTextHighlighting();
  initializeHighContrast();
})();

// Listen for toggle messages from background
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'toggleExtension') {
    isEnabled = request.enabled;
    if (isEnabled) {
      analyzeAndTransformPage();
      startMutationObserver();
    } else {
      stopMutationObserver();
    }
  } else if (request.action === 'featureChanged') {
    features[request.feature] = request.enabled;
    if (request.feature === 'textHighlight') {
      if (request.enabled) {
        initializeTextHighlighting();
      } else {
        cleanupTextHighlighting();
      }
    } else if (request.feature === 'highContrast') {
      if (request.enabled) {
        applyHighContrast();
      } else {
        removeHighContrast();
      }
    } else {
      // Re-analyze page if AI feature changed
      if (isEnabled) {
        analyzeAndTransformPage();
      }
    }
  } else if (request.action === 'readerSettingsChanged') {
    readerSettings = request.settings || readerSettings;
    if (readerIsActive && readerModal) {
      // Update font size immediately
      const wordDisplay = document.getElementById('a11y-reader-word');
      if (wordDisplay) {
        wordDisplay.style.fontSize = `${readerSettings.fontSize}px`;
      }
      
      // Update modal sliders
      const modalSpeedSlider = document.getElementById('a11y-reader-speed-slider');
      const modalSpeedLabel = document.getElementById('a11y-reader-speed-label');
      if (modalSpeedSlider) modalSpeedSlider.value = readerSettings.speed;
      if (modalSpeedLabel) modalSpeedLabel.textContent = `Speed: ${readerSettings.speed} WPM`;
      
      const modalFontSizeSlider = document.getElementById('a11y-reader-fontsize-slider');
      const modalFontSizeLabel = document.getElementById('a11y-reader-fontsize-label');
      if (modalFontSizeSlider) modalFontSizeSlider.value = readerSettings.fontSize;
      if (modalFontSizeLabel) modalFontSizeLabel.textContent = `Text Size: ${readerSettings.fontSize}px`;
      
      // Restart with new speed if reading
      if (!readerIsPaused) {
        clearTimeout(readerInterval);
        displayNextWord();
      }
    }
  } else if (request.action === 'readerControl') {
    handleReaderControl(request.command);
  } else if (request.action === 'getReaderStatus') {
    sendResponse({
      isActive: readerIsActive,
      isPaused: readerIsPaused,
      currentWord: readerCurrentIndex,
      totalWords: readerWords.length,
      speed: readerSettings.speed,
      fontSize: readerSettings.fontSize
    });
    return true;
  }
  return true;
});

// Handle reader control commands from popup
function handleReaderControl(command) {
  switch (command) {
    case 'pause':
      if (readerIsActive) {
        readerIsPaused = true;
        clearTimeout(readerInterval);
        updateReaderControlsUI();
        notifyPopupReaderStatus(true);
      }
      break;
    case 'resume':
      if (readerIsActive) {
        readerIsPaused = false;
        updateReaderControlsUI();
        displayNextWord();
        notifyPopupReaderStatus(true);
      }
      break;
    case 'stop':
      stopReader();
      break;
  }
}

// Extract page content for AI analysis
function extractPageContent() {
  const content = {
    url: window.location.href,
    title: document.title,
    html: getCleanHTML(document.body),
    textContent: extractTextContent(),
    images: extractImages(),
    forms: extractForms(),
    interactive: extractInteractiveElements()
  };
  
  return content;
}

// Get clean HTML structure (limited to avoid token limits)
function getCleanHTML(element) {
  const clone = element.cloneNode(true);
  
  // Remove scripts, styles, and other non-content elements
  clone.querySelectorAll('script, style, noscript, iframe, embed, object').forEach(el => el.remove());
  
  // Limit depth and content to avoid token limits
  const html = clone.outerHTML;
  // Truncate if too long (keep first 50000 chars)
  return html.length > 50000 ? html.substring(0, 50000) + '...' : html;
}

// Extract meaningful text content
function extractTextContent() {
  const textElements = document.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, td, th, span, div, a, button, label');
  const texts = Array.from(textElements)
    .map(el => {
      const text = el.textContent?.trim();
      return text && text.length > 0 ? text.substring(0, 200) : null;
    })
    .filter(text => text !== null)
    .slice(0, 100); // Limit to first 100 elements
  
  return texts.join('\n');
}

// Extract image information
function extractImages() {
  const images = Array.from(document.querySelectorAll('img'));
  return images.map((img, index) => ({
    index,
    src: img.src || img.getAttribute('src') || '',
    alt: img.alt || '',
    title: img.title || '',
    context: getElementContext(img)
  }));
}

// Extract form information
function extractForms() {
  const forms = Array.from(document.querySelectorAll('form'));
  return forms.map((form, index) => ({
    index,
    id: form.id || null,
    inputs: Array.from(form.querySelectorAll('input, textarea, select')).map(input => ({
      type: input.type || input.tagName.toLowerCase(),
      id: input.id || null,
      name: input.name || null,
      label: findLabelForInput(input)?.textContent?.trim() || null,
      required: input.required || false
    }))
  }));
}

// Find label associated with input
function findLabelForInput(input) {
  if (input.id) {
    const label = document.querySelector(`label[for="${input.id}"]`);
    if (label) return label;
  }
  
  // Check for parent label
  let parent = input.parentElement;
  while (parent && parent.tagName !== 'FORM' && parent.tagName !== 'BODY') {
    if (parent.tagName === 'LABEL') {
      return parent;
    }
    parent = parent.parentElement;
  }
  
  return null;
}

// Extract interactive elements
function extractInteractiveElements() {
  const interactive = [];
  
  // Buttons
  document.querySelectorAll('button, [role="button"]').forEach((el, index) => {
    interactive.push({
      type: 'button',
      index,
      text: el.textContent?.trim() || '',
      ariaLabel: el.getAttribute('aria-label') || null,
      context: getElementContext(el)
    });
  });
  
  // Links
  document.querySelectorAll('a[href]').forEach((el, index) => {
    interactive.push({
      type: 'link',
      index,
      text: el.textContent?.trim() || '',
      href: el.href || '',
      ariaLabel: el.getAttribute('aria-label') || null
    });
  });
  
  return interactive;
}

// Get context around an element (parent and siblings)
function getElementContext(element) {
  const context = [];
  let parent = element.parentElement;
  let depth = 0;
  
  while (parent && depth < 3) {
    const tag = parent.tagName.toLowerCase();
    const id = parent.id;
    const classes = parent.className;
    context.push({
      tag,
      id: id || null,
      classes: classes || null
    });
    parent = parent.parentElement;
    depth++;
  }
  
  return context;
}

// Analyze page and apply transformations
async function analyzeAndTransformPage() {
  if (isProcessing || !isEnabled) return;
  
  // Check if AI feature mode is enabled
  const settings = await chrome.storage.local.get(['aiFeatureMode']);
  if (!settings.aiFeatureMode) {
    // AI features disabled, skip analysis
    console.log('AI Feature Mode disabled - skipping page analysis');
    return;
  }
  
  isProcessing = true;
  
  try {
    // Extract page content
    const pageData = extractPageContent();
    
    // Send to background for AI processing
    let response;
    try {
      response = await safeSendMessage({
        action: 'analyzePage',
        data: pageData
      });
    } catch (error) {
      // Handle extension context invalidated
      if (error.message && error.message.includes('Extension context invalidated')) {
        console.log('Extension context invalidated - skipping page analysis');
        isProcessing = false;
        return;
      }
      throw error; // Re-throw other errors
    }
    
    if (response && response.success && response.data) {
      await applyTransformations(response.data);
      console.log('Accessibility enhancements applied successfully');
    } else if (response) {
      console.warn('Failed to analyze page:', response.error);
      // Apply basic accessibility improvements as fallback
      applyBasicImprovements();
    }
  } catch (error) {
    // Handle extension context invalidated or other errors
    if (error.message && error.message.includes('Extension context invalidated')) {
      console.log('Extension context invalidated - skipping page analysis');
      isProcessing = false;
      return;
    }
    console.error('Error in page analysis:', error);
    applyBasicImprovements();
  } finally {
    isProcessing = false;
  }
}

// Apply AI-generated transformations
async function applyTransformations(data) {
  // Apply element transformations (filter by features)
  if (data.transformations) {
    for (const transformation of data.transformations) {
      try {
        // Check if transformation should be applied based on features
        if (shouldApplyTransformation(transformation)) {
          await applyTransformation(transformation);
        }
      } catch (error) {
        console.error('Error applying transformation:', error, transformation);
      }
    }
  }
  
  // Add new elements (filter by features)
  if (data.additions) {
    for (const addition of data.additions) {
      try {
        if (shouldApplyAddition(addition)) {
          await applyAddition(addition);
        }
      } catch (error) {
        console.error('Error applying addition:', error, addition);
      }
    }
  }
  
  // Ensure heading hierarchy (if enabled)
  if (features.headings && data.headingHierarchy) {
    ensureHeadingHierarchy(data.headingHierarchy);
  }
  
  // Add landmarks (if enabled)
  if (features.landmarks && data.landmarks) {
    ensureLandmarks(data.landmarks);
  }
}

// Check if transformation should be applied based on feature flags
function shouldApplyTransformation(transformation) {
  // Semantic HTML
  if (transformation.semanticElement && transformation.semanticElement !== 'none') {
    if (!features.semanticHTML) return false;
  }
  
  // ARIA attributes
  if (transformation.attributes) {
    const hasAria = 'aria-label' in transformation.attributes || 
                    'role' in transformation.attributes ||
                    'aria-labelledby' in transformation.attributes ||
                    'aria-describedby' in transformation.attributes;
    if (hasAria && !features.aria) return false;
  }
  
  // Heading level
  if (transformation.headingLevel && !features.headings) return false;
  
  // Alt text
  if (transformation.attributes && 'alt' in transformation.attributes) {
    if (!features.altText) return false;
  }
  
  // Keyboard navigation
  if (transformation.attributes && 'tabindex' in transformation.attributes) {
    if (!features.keyboardNav) return false;
  }
  
  // Landmarks
  if (transformation.landmark && !features.landmarks) return false;
  
  return true;
}

// Check if addition should be applied based on feature flags
function shouldApplyAddition(addition) {
  if (addition.type === 'skip-link' && !features.keyboardNav) return false;
  if (addition.type === 'landmark' && !features.landmarks) return false;
  if (addition.type === 'heading' && !features.headings) return false;
  if (addition.type === 'label' && !features.formLabels) return false;
  return true;
}

// Apply a single transformation
async function applyTransformation(transformation) {
  const elements = document.querySelectorAll(transformation.selector);
  
  if (elements.length === 0) {
    // Try to find element by other means if selector fails
    return;
  }
  
  elements.forEach(element => {
    if (processedElements.has(element)) return;
    
    try {
      // Preserve event listeners by cloning and replacing
      const newElement = applyTransformationToElement(element, transformation);
      
      if (newElement && transformation.action === 'replace') {
        element.parentNode.replaceChild(newElement, element);
        processedElements.add(newElement);
      } else {
        processedElements.add(element);
      }
    } catch (error) {
      console.error('Error transforming element:', error);
    }
  });
}

// Apply transformation to a single element
function applyTransformationToElement(element, transformation) {
  if (transformation.action === 'modify') {
    // Modify existing element
    if (transformation.attributes) {
      Object.entries(transformation.attributes).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          element.setAttribute(key, value);
        }
      });
    }
    
    // Change semantic element if needed
    if (transformation.semanticElement && transformation.semanticElement !== 'none') {
      const newElement = document.createElement(transformation.semanticElement);
      Array.from(element.attributes).forEach(attr => {
        newElement.setAttribute(attr.name, attr.value);
      });
      newElement.innerHTML = element.innerHTML;
      element.parentNode.replaceChild(newElement, element);
      return newElement;
    }
    
    return element;
  } else if (transformation.action === 'replace') {
    // Create new element from HTML
    const temp = document.createElement('div');
    temp.innerHTML = transformation.html;
    const newElement = temp.firstElementChild;
    
    // Preserve event listeners by copying them (basic approach)
    // Note: This is a simplified approach; complex event handling may need adjustment
    
    return newElement;
  } else if (transformation.action === 'add') {
    // Add attributes to existing element
    if (transformation.attributes) {
      Object.entries(transformation.attributes).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          element.setAttribute(key, value);
        }
      });
    }
    return element;
  }
  
  return element;
}

// Apply addition (new elements)
async function applyAddition(addition) {
  let target = null;
  
  if (addition.target) {
    const targets = document.querySelectorAll(addition.target);
    target = targets[0] || document.body;
  } else {
    target = document.body;
  }
  
  const temp = document.createElement('div');
  temp.innerHTML = addition.html;
  const newElement = temp.firstElementChild;
  
  if (!newElement) return;
  
  switch (addition.position) {
    case 'before':
      target.parentNode.insertBefore(newElement, target);
      break;
    case 'after':
      target.parentNode.insertBefore(newElement, target.nextSibling);
      break;
    case 'prepend':
      target.insertBefore(newElement, target.firstChild);
      break;
    case 'append':
    default:
      target.appendChild(newElement);
      break;
  }
  
  // Special handling for skip links
  if (addition.type === 'skip-link') {
    newElement.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = newElement.getAttribute('href')?.substring(1);
      if (targetId) {
        const targetElement = document.getElementById(targetId);
        if (targetElement) {
          targetElement.focus();
          targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    });
  }
}

// Ensure proper heading hierarchy
function ensureHeadingHierarchy(hierarchy) {
  Object.entries(hierarchy).forEach(([level, selectors]) => {
    const levelNum = parseInt(level.substring(1));
    selectors.forEach(selector => {
      try {
        const elements = document.querySelectorAll(selector);
        elements.forEach(el => {
          const newHeading = document.createElement(level);
          Array.from(el.attributes).forEach(attr => {
            newHeading.setAttribute(attr.name, attr.value);
          });
          newHeading.innerHTML = el.innerHTML;
          el.parentNode.replaceChild(newHeading, el);
        });
      } catch (error) {
        console.error('Error updating heading hierarchy:', error);
      }
    });
  });
}

// Ensure landmark regions
function ensureLandmarks(landmarks) {
  landmarks.forEach(landmark => {
    try {
      const elements = document.querySelectorAll(landmark.selector);
      elements.forEach(el => {
        if (!el.getAttribute('role')) {
          el.setAttribute('role', landmark.type);
        }
        if (!el.getAttribute('aria-label') && !el.querySelector('h1, h2, h3, h4, h5, h6')) {
          // Add a basic label if none exists
          const label = getLandmarkLabel(landmark.type);
          if (label) {
            el.setAttribute('aria-label', label);
          }
        }
      });
    } catch (error) {
      console.error('Error adding landmarks:', error);
    }
  });
}

// Get default label for landmark type
function getLandmarkLabel(type) {
  const labels = {
    'navigation': 'Navigation',
    'main': 'Main content',
    'complementary': 'Complementary content',
    'banner': 'Site header',
    'contentinfo': 'Site footer',
    'search': 'Search'
  };
  return labels[type] || null;
}

// Apply basic accessibility improvements as fallback
function applyBasicImprovements() {
  // Add basic ARIA labels to buttons without text (if ARIA feature enabled)
  if (features.aria) {
    document.querySelectorAll('button:not([aria-label]):empty, button:not([aria-label])').forEach(button => {
      if (!button.textContent?.trim() && !button.getAttribute('aria-label')) {
        const icon = button.querySelector('img, svg, i');
        if (icon) {
          button.setAttribute('aria-label', 'Button');
        }
      }
    });
  }
  
  // Ensure images have alt attributes (if alt text feature enabled)
  if (features.altText) {
    document.querySelectorAll('img:not([alt])').forEach(img => {
      if (!img.getAttribute('alt')) {
        img.setAttribute('alt', '');
      }
    });
  }
  
  // Add basic landmarks (if landmarks feature enabled)
  if (features.landmarks) {
    if (!document.querySelector('nav[role="navigation"], [role="navigation"]')) {
      const navs = document.querySelectorAll('nav');
      if (navs.length > 0) {
        navs[0].setAttribute('role', 'navigation');
      }
    }
    
    if (!document.querySelector('main, [role="main"]')) {
      const main = document.querySelector('article, .main, #main, #content');
      if (main) {
        let mainElement = main;
        if (main.tagName.toLowerCase() !== 'main') {
          const newMain = document.createElement('main');
          Array.from(main.attributes).forEach(attr => {
            newMain.setAttribute(attr.name, attr.value);
          });
          newMain.innerHTML = main.innerHTML;
          main.parentNode.replaceChild(newMain, main);
          mainElement = newMain;
        }
        mainElement.setAttribute('role', 'main');
      }
    }
  }
}

// Start mutation observer for dynamic content
function startMutationObserver() {
  if (mutationObserver) return;
  
  mutationObserver = new MutationObserver((mutations) => {
    // Debounce re-analysis
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const hasSignificantChanges = mutations.some(mutation => {
        // Only re-analyze if significant content was added
        return mutation.addedNodes.length > 0 && 
               Array.from(mutation.addedNodes).some(node => 
                 node.nodeType === Node.ELEMENT_NODE && 
                 !['script', 'style', 'noscript'].includes(node.tagName?.toLowerCase())
               );
      });
      
      if (hasSignificantChanges && !isProcessing) {
        // Re-analyze only new content sections
        analyzeAndTransformPage();
      }
    }, DEBOUNCE_DELAY);
  });
  
  mutationObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: false
  });
}

// Stop mutation observer
function stopMutationObserver() {
  if (mutationObserver) {
    mutationObserver.disconnect();
    mutationObserver = null;
  }
  clearTimeout(debounceTimer);
}

// ============================================
// TEXT HIGHLIGHTING AND WORD READER FEATURES
// ============================================

// Initialize text highlighting feature
function initializeTextHighlighting() {
  if (!features.textHighlight) return;
  
  // Create highlight overlay
  if (!highlightOverlay) {
    highlightOverlay = document.createElement('div');
    highlightOverlay.id = 'a11y-highlight-overlay';
    highlightOverlay.style.cssText = `
      position: absolute;
      background: rgba(102, 126, 234, 0.3);
      pointer-events: none;
      z-index: 999998;
      border: 2px solid rgba(102, 126, 234, 0.6);
      display: none;
    `;
    document.body.appendChild(highlightOverlay);
  }
  
  // Track shift key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Shift' || e.keyCode === 16) {
      shiftPressed = true;
    }
    
    // Keyboard shortcuts for reader controls
    if (e.shiftKey && readerIsActive) {
      if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        adjustReaderSpeed(-10); // Decrease speed
      } else if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        adjustReaderSpeed(10); // Increase speed
      } else if (e.key === ',' || e.key === '<') {
        e.preventDefault();
        adjustReaderFontSize(-4); // Decrease font size
      } else if (e.key === '.' || e.key === '>') {
        e.preventDefault();
        adjustReaderFontSize(4); // Increase font size
      }
    }
  });
  
  document.addEventListener('keyup', (e) => {
    if (e.key === 'Shift' || e.keyCode === 16) {
      shiftPressed = false;
      hideHighlight();
    }
  });
  
  // Mouse move handler
  document.addEventListener('mousemove', handleMouseMove, true);
  
  // Click handler
  document.addEventListener('click', handleTextClick, true);
}

// Handle mouse movement for highlighting
function handleMouseMove(e) {
  if (!features.textHighlight || !shiftPressed) {
    hideHighlight();
    return;
  }
  
  const target = e.target;
  const textElement = findTextElement(target);
  
  if (textElement && hasTextContent(textElement)) {
    highlightElement(textElement);
  } else {
    hideHighlight();
  }
}

// Find the best text element to highlight
function findTextElement(element) {
  // Text elements to consider
  const textTags = ['p', 'span', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 
                    'li', 'td', 'th', 'article', 'section', 'blockquote', 
                    'label', 'a', 'button'];
  
  let current = element;
  let depth = 0;
  const maxDepth = 5;
  
  while (current && current !== document.body && depth < maxDepth) {
    if (textTags.includes(current.tagName?.toLowerCase())) {
      const text = getTextContent(current);
      if (text && text.trim().length > 0) {
        return current;
      }
    }
    current = current.parentElement;
    depth++;
  }
  
  return null;
}

// Check if element has text content
function hasTextContent(element) {
  const text = getTextContent(element);
  return text && text.trim().length > 0;
}

// Get text content of element (excluding children)
function getTextContent(element) {
  if (!element) return '';
  
  // Get direct text nodes
  let text = '';
  for (const node of element.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent;
    }
  }
  
  // If no direct text, get all text
  if (!text.trim()) {
    text = element.textContent || element.innerText || '';
  }
  
  return text.trim();
}

// Highlight an element
function highlightElement(element) {
  if (highlightedElement === element) return;
  
  highlightedElement = element;
  const rect = element.getBoundingClientRect();
  
  highlightOverlay.style.display = 'block';
  highlightOverlay.style.left = `${rect.left + window.scrollX}px`;
  highlightOverlay.style.top = `${rect.top + window.scrollY}px`;
  highlightOverlay.style.width = `${rect.width}px`;
  highlightOverlay.style.height = `${rect.height}px`;
}

// Hide highlight
function hideHighlight() {
  if (highlightOverlay) {
    highlightOverlay.style.display = 'none';
  }
  highlightedElement = null;
}

// Handle click on highlighted text
function handleTextClick(e) {
  if (!features.textHighlight || !shiftPressed || !highlightedElement) {
    return;
  }
  
  e.preventDefault();
  e.stopPropagation();
  
  const text = getTextContent(highlightedElement);
  if (text && text.trim().length > 0) {
    startReader(highlightedElement);
  }
}

// Get element type for color coding
function getElementType(element) {
  if (!element) return 'paragraph';
  
  const tagName = element.tagName?.toLowerCase();
  const role = element.getAttribute('role');
  
  // Check for headings
  if (tagName && /^h[1-6]$/.test(tagName)) {
    return 'heading';
  }
  
  // Check for navigation
  if (tagName === 'nav' || role === 'navigation') {
    return 'navigation';
  }
  
  // Check for links
  if (tagName === 'a' || role === 'link') {
    return 'link';
  }
  
  // Check for paragraphs
  if (tagName === 'p') {
    return 'paragraph';
  }
  
  // Check for lists
  if (tagName === 'li' || tagName === 'ul' || tagName === 'ol') {
    return 'list';
  }
  
  // Check for buttons
  if (tagName === 'button' || role === 'button') {
    return 'button';
  }
  
  // Check parent elements
  let current = element.parentElement;
  let depth = 0;
  const maxDepth = 3;
  
  while (current && depth < maxDepth) {
    const parentTag = current.tagName?.toLowerCase();
    const parentRole = current.getAttribute('role');
    
    if (parentTag === 'nav' || parentRole === 'navigation') {
      return 'navigation';
    }
    if (parentTag === 'a' || parentRole === 'link') {
      return 'link';
    }
    if (parentTag === 'p') {
      return 'paragraph';
    }
    if (['ul', 'ol', 'li'].includes(parentTag)) {
      return 'list';
    }
    if (parentTag === 'button' || parentRole === 'button') {
      return 'button';
    }
    if (/^h[1-6]$/.test(parentTag)) {
      return 'heading';
    }
    
    current = current.parentElement;
    depth++;
  }
  
  // Default to paragraph
  return 'paragraph';
}

// Extract text with element type information
function extractTextWithTypes(element) {
  const words = [];
  
  // Get all text nodes and their parent elements
  const walker = document.createTreeWalker(
    element,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
    {
      acceptNode: function(node) {
        if (node.nodeType === Node.TEXT_NODE) {
          return NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_SKIP;
      }
    },
    false
  );
  
  let node;
  while (node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent.trim();
      if (text) {
        // Get the element type for this text node's parent
        const parentElement = node.parentElement || element;
        const elementType = getElementType(parentElement);
        
        // Split into words and preserve element type
        const textWords = text.split(/\s+/).filter(w => w.length > 0);
        textWords.forEach(word => {
          words.push({
            word: word,
            type: elementType
          });
        });
      }
    }
  }
  
  // If no text nodes found, use textContent as fallback
  if (words.length === 0) {
    const elementType = getElementType(element);
    const text = element.textContent || element.innerText || '';
    const textWords = text.split(/\s+/).filter(w => w.length > 0);
    textWords.forEach(word => {
      words.push({
        word: word,
        type: elementType
      });
    });
  }
  
  return words;
}

// Start word-by-word reader (pure JavaScript - no AI needed)
function startReader(element) {
  // Extract words with element type information
  readerWords = extractTextWithTypes(element);
  if (readerWords.length === 0) return;
  
  readerCurrentIndex = 0;
  readerIsPaused = false;
  readerIsActive = true;
  
  // Create or show modal
  if (!readerModal) {
    createReaderModal();
  }
  
  readerModal.style.display = 'flex';
  document.body.style.overflow = 'hidden'; // Prevent scrolling
  
  // Create and show controls on page
  createReaderControls();
  
  // Notify popup that reader started
  notifyPopupReaderStatus(true);
  
  // Start reading
  displayNextWord();
}

// Create reader modal with controls
function createReaderModal() {
  readerModal = document.createElement('div');
  readerModal.id = 'a11y-reader-modal';
  readerModal.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.9);
    display: none;
    align-items: center;
    justify-content: center;
    z-index: 999999;
    flex-direction: column;
    padding: 20px;
    box-sizing: border-box;
  `;
  
  // Word display container
  const wordContainer = document.createElement('div');
  wordContainer.style.cssText = `
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 100%;
  `;
  
  // Type label
  const typeLabel = document.createElement('div');
  typeLabel.id = 'a11y-reader-type-label';
  typeLabel.style.cssText = `
    color: rgba(255, 255, 255, 0.7);
    font-size: 14px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 2px;
    margin-bottom: 10px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  `;
  
  const wordDisplay = document.createElement('div');
  wordDisplay.id = 'a11y-reader-word';
  wordDisplay.style.cssText = `
    color: white;
    font-size: ${readerSettings.fontSize}px;
    font-weight: bold;
    text-align: center;
    padding: 40px;
    max-width: 90%;
    word-wrap: break-word;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  `;
  
  wordContainer.appendChild(typeLabel);
  wordContainer.appendChild(wordDisplay);
  
  // Create controls container
  const controlsContainer = document.createElement('div');
  controlsContainer.id = 'a11y-reader-modal-controls';
  controlsContainer.style.cssText = `
    width: 100%;
    max-width: 600px;
    background: rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    padding: 20px;
    margin-top: 20px;
    backdrop-filter: blur(10px);
  `;
  
  // Speed control
  const speedControl = document.createElement('div');
  speedControl.style.cssText = `
    margin-bottom: 20px;
  `;
  
  const speedLabel = document.createElement('label');
  speedLabel.textContent = `Speed: ${readerSettings.speed} WPM`;
  speedLabel.id = 'a11y-reader-speed-label';
  speedLabel.style.cssText = `
    display: block;
    color: white;
    font-size: 14px;
    margin-bottom: 8px;
    font-weight: 500;
  `;
  
  const speedSlider = document.createElement('input');
  speedSlider.type = 'range';
  speedSlider.id = 'a11y-reader-speed-slider';
  speedSlider.min = '50';
  speedSlider.max = '500';
  speedSlider.value = readerSettings.speed;
  speedSlider.step = '10';
  speedSlider.style.cssText = `
    width: 100%;
    height: 6px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.3);
    outline: none;
    cursor: pointer;
    -webkit-appearance: none;
    appearance: none;
  `;
  
  // Style the slider thumb
  speedSlider.addEventListener('input', function() {
    this.style.setProperty('--value', this.value);
  });
  
  // Add CSS for slider thumb
  const speedSliderStyle = document.createElement('style');
  speedSliderStyle.textContent = `
    #a11y-reader-speed-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #667eea;
      cursor: pointer;
      border: 2px solid white;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
    }
    #a11y-reader-speed-slider::-moz-range-thumb {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #667eea;
      cursor: pointer;
      border: 2px solid white;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
    }
  `;
  document.head.appendChild(speedSliderStyle);
  
  speedSlider.addEventListener('input', (e) => {
    const value = parseInt(e.target.value);
    speedLabel.textContent = `Speed: ${value} WPM`;
    adjustReaderSpeed(value - readerSettings.speed);
  });
  
  const speedHint = document.createElement('small');
  speedHint.textContent = 'Shift+Z: slower | Shift+X: faster';
  speedHint.style.cssText = `
    display: block;
    color: rgba(255, 255, 255, 0.7);
    font-size: 11px;
    margin-top: 4px;
  `;
  
  speedControl.appendChild(speedLabel);
  speedControl.appendChild(speedSlider);
  speedControl.appendChild(speedHint);
  
  // Font size control
  const fontSizeControl = document.createElement('div');
  fontSizeControl.style.cssText = `
    margin-bottom: 20px;
  `;
  
  const fontSizeLabel = document.createElement('label');
  fontSizeLabel.textContent = `Text Size: ${readerSettings.fontSize}px`;
  fontSizeLabel.id = 'a11y-reader-fontsize-label';
  fontSizeLabel.style.cssText = `
    display: block;
    color: white;
    font-size: 14px;
    margin-bottom: 8px;
    font-weight: 500;
  `;
  
  const fontSizeSlider = document.createElement('input');
  fontSizeSlider.type = 'range';
  fontSizeSlider.id = 'a11y-reader-fontsize-slider';
  fontSizeSlider.min = '24';
  fontSizeSlider.max = '120';
  fontSizeSlider.value = readerSettings.fontSize;
  fontSizeSlider.step = '4';
  fontSizeSlider.style.cssText = `
    width: 100%;
    height: 6px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.3);
    outline: none;
    cursor: pointer;
    -webkit-appearance: none;
    appearance: none;
  `;
  
  // Add CSS for font size slider thumb
  const fontSizeSliderStyle = document.createElement('style');
  fontSizeSliderStyle.textContent = `
    #a11y-reader-fontsize-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #667eea;
      cursor: pointer;
      border: 2px solid white;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
    }
    #a11y-reader-fontsize-slider::-moz-range-thumb {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #667eea;
      cursor: pointer;
      border: 2px solid white;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
    }
  `;
  document.head.appendChild(fontSizeSliderStyle);
  
  fontSizeSlider.addEventListener('input', (e) => {
    const value = parseInt(e.target.value);
    fontSizeLabel.textContent = `Text Size: ${value}px`;
    adjustReaderFontSize(value - readerSettings.fontSize);
  });
  
  const fontSizeHint = document.createElement('small');
  fontSizeHint.textContent = 'Shift+<: smaller | Shift+>: larger';
  fontSizeHint.style.cssText = `
    display: block;
    color: rgba(255, 255, 255, 0.7);
    font-size: 11px;
    margin-top: 4px;
  `;
  
  fontSizeControl.appendChild(fontSizeLabel);
  fontSizeControl.appendChild(fontSizeSlider);
  fontSizeControl.appendChild(fontSizeHint);
  
  controlsContainer.appendChild(speedControl);
  controlsContainer.appendChild(fontSizeControl);
  
  readerModal.appendChild(wordContainer);
  readerModal.appendChild(controlsContainer);
  document.body.appendChild(readerModal);
  
  // Close on ESC key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && readerModal && readerModal.style.display !== 'none') {
      stopReader();
    }
  });
  
  // Close on click outside word
  readerModal.addEventListener('click', (e) => {
    if (e.target === readerModal) {
      stopReader();
    }
  });
}

// Get color for element type (high contrast colors)
function getColorForElementType(type) {
  const colors = {
    'heading': '#FFFF00',      // Yellow - high contrast
    'navigation': '#00FFFF',   // Cyan - high contrast
    'link': '#FF00FF',         // Magenta - high contrast
    'paragraph': '#FFFFFF',    // White - default
    'list': '#00FF00',         // Green - high contrast
    'button': '#FFA500'        // Orange - high contrast
  };
  return colors[type] || '#FFFFFF';
}

// Display next word (pure JavaScript text processing)
function displayNextWord() {
  if (readerIsPaused || !readerIsActive) return;
  
  if (readerCurrentIndex >= readerWords.length) {
    stopReader();
    return;
  }
  
  const wordDisplay = document.getElementById('a11y-reader-word');
  if (!wordDisplay) return;
  
  // Update font size if settings changed
  wordDisplay.style.fontSize = `${readerSettings.fontSize}px`;
  
  // Get current word and its type
  const currentWord = readerWords[readerCurrentIndex];
  const wordText = typeof currentWord === 'string' ? currentWord : currentWord.word;
  const wordType = typeof currentWord === 'string' ? 'paragraph' : currentWord.type;
  
  // Set color based on element type
  const color = getColorForElementType(wordType);
  wordDisplay.style.color = color;
  
  // Display current word
  wordDisplay.textContent = wordText;
  
  // Add type indicator (optional - can be removed if too cluttered)
  const typeLabel = document.getElementById('a11y-reader-type-label');
  if (typeLabel) {
    typeLabel.textContent = wordType.charAt(0).toUpperCase() + wordType.slice(1);
    typeLabel.style.color = color;
  }
  
  readerCurrentIndex++;
  
  // Calculate delay (words per minute to milliseconds per word)
  const wpm = readerSettings.speed;
  const delay = (60 / wpm) * 1000;
  
  clearTimeout(readerInterval);
  readerInterval = setTimeout(() => {
    if (!readerIsPaused && readerIsActive) {
      displayNextWord();
    }
  }, delay);
  
  // Update progress in popup and on page
  updateReaderProgress();
  updateReaderControlsUI();
}

// Create reader controls on the page (bottom right)
function createReaderControls() {
  if (readerControls) {
    readerControls.style.display = 'block';
    return;
  }
  
  readerControls = document.createElement('div');
  readerControls.id = 'a11y-reader-controls';
  readerControls.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    background: white;
    border: 2px solid #667eea;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    z-index: 999999;
    min-width: 200px;
    max-width: 250px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  `;
  
  const header = document.createElement('div');
  header.style.cssText = `
    background: #667eea;
    color: white;
    padding: 10px 15px;
    border-radius: 6px 6px 0 0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-weight: 600;
    font-size: 14px;
  `;
  
  const title = document.createElement('span');
  title.textContent = 'Word Reader';
  
  const closeBtn = document.createElement('button');
  closeBtn.textContent = '×';
  closeBtn.style.cssText = `
    background: transparent;
    border: none;
    color: white;
    font-size: 20px;
    cursor: pointer;
    padding: 0;
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 4px;
    transition: background 0.2s;
  `;
  closeBtn.addEventListener('click', stopReader);
  closeBtn.addEventListener('mouseenter', () => {
    closeBtn.style.background = 'rgba(255, 255, 255, 0.2)';
  });
  closeBtn.addEventListener('mouseleave', () => {
    closeBtn.style.background = 'transparent';
  });
  
  header.appendChild(title);
  header.appendChild(closeBtn);
  
  const body = document.createElement('div');
  body.style.cssText = `
    padding: 15px;
  `;
  
  const progress = document.createElement('div');
  progress.id = 'a11y-reader-progress';
  progress.style.cssText = `
    text-align: center;
    margin-bottom: 12px;
    font-size: 13px;
    color: #666;
    font-weight: 500;
  `;
  progress.textContent = '0 / 0';
  
  const buttons = document.createElement('div');
  buttons.style.cssText = `
    display: flex;
    gap: 8px;
  `;
  
  const pauseBtn = document.createElement('button');
  pauseBtn.id = 'a11y-reader-pause';
  pauseBtn.textContent = 'Pause';
  pauseBtn.style.cssText = `
    flex: 1;
    padding: 8px 12px;
    border: 1px solid #ddd;
    border-radius: 4px;
    background: white;
    color: #333;
    cursor: pointer;
    font-size: 13px;
    font-weight: 500;
    transition: all 0.2s;
  `;
  pauseBtn.addEventListener('click', () => {
    if (readerIsPaused) {
      readerIsPaused = false;
      pauseBtn.textContent = 'Pause';
      displayNextWord();
    } else {
      readerIsPaused = true;
      pauseBtn.textContent = 'Resume';
      clearTimeout(readerInterval);
    }
    notifyPopupReaderStatus(true);
  });
  pauseBtn.addEventListener('mouseenter', () => {
    pauseBtn.style.background = '#f5f5f5';
    pauseBtn.style.borderColor = '#667eea';
  });
  pauseBtn.addEventListener('mouseleave', () => {
    pauseBtn.style.background = 'white';
    pauseBtn.style.borderColor = '#ddd';
  });
  
  const stopBtn = document.createElement('button');
  stopBtn.id = 'a11y-reader-stop';
  stopBtn.textContent = 'Stop';
  stopBtn.style.cssText = `
    flex: 1;
    padding: 8px 12px;
    border: 1px solid #dc3545;
    border-radius: 4px;
    background: #dc3545;
    color: white;
    cursor: pointer;
    font-size: 13px;
    font-weight: 500;
    transition: all 0.2s;
  `;
  stopBtn.addEventListener('click', stopReader);
  stopBtn.addEventListener('mouseenter', () => {
    stopBtn.style.background = '#c82333';
    stopBtn.style.borderColor = '#bd2130';
  });
  stopBtn.addEventListener('mouseleave', () => {
    stopBtn.style.background = '#dc3545';
    stopBtn.style.borderColor = '#dc3545';
  });
  
  buttons.appendChild(pauseBtn);
  buttons.appendChild(stopBtn);
  
  body.appendChild(progress);
  body.appendChild(buttons);
  
  readerControls.appendChild(header);
  readerControls.appendChild(body);
  document.body.appendChild(readerControls);
}

// Update reader controls UI
function updateReaderControlsUI() {
  if (!readerControls || !readerIsActive) return;
  
  const progress = document.getElementById('a11y-reader-progress');
  const pauseBtn = document.getElementById('a11y-reader-pause');
  
  if (progress) {
    progress.textContent = `${readerCurrentIndex} / ${readerWords.length}`;
  }
  
  if (pauseBtn) {
    pauseBtn.textContent = readerIsPaused ? 'Resume' : 'Pause';
  }
}

// Stop reader
function stopReader() {
  if (readerInterval) {
    clearTimeout(readerInterval);
    readerInterval = null;
  }
  
  readerIsActive = false;
  readerIsPaused = false;
  
  if (readerModal) {
    readerModal.style.display = 'none';
  }
  
  if (readerControls) {
    readerControls.style.display = 'none';
  }
  
  document.body.style.overflow = '';
  readerCurrentIndex = 0;
  readerWords = [];
  shiftPressed = false;
  hideHighlight();
  
  // Notify popup that reader stopped
  notifyPopupReaderStatus(false);
}

// Helper function to safely send runtime messages
function safeSendMessage(message) {
  try {
    // Check if runtime is still available
    if (!chrome.runtime || !chrome.runtime.id) {
      return Promise.reject(new Error('Extension context invalidated'));
    }
    
    return chrome.runtime.sendMessage(message);
  } catch (error) {
    // Handle synchronous errors (like extension context invalidated)
    if (error.message && error.message.includes('Extension context invalidated')) {
      return Promise.reject(error);
    }
    throw error;
  }
}

// Notify popup of reader status
function notifyPopupReaderStatus(isActive) {
  safeSendMessage({
    action: 'readerStatusChanged',
    isActive: isActive,
    isPaused: readerIsPaused,
    currentWord: readerCurrentIndex,
    totalWords: readerWords.length,
    speed: readerSettings.speed,
    fontSize: readerSettings.fontSize
  }).catch((error) => {
    // Handle extension context invalidated or other errors
    if (error.message && error.message.includes('Extension context invalidated')) {
      // Extension was reloaded, stop trying to send messages
      console.log('Extension context invalidated - stopping reader notifications');
      return;
    }
    // Popup might not be open, ignore other errors silently
  });
}

// Update progress periodically while reading
function updateReaderProgress() {
  if (readerIsActive && !readerIsPaused) {
    notifyPopupReaderStatus(true);
  }
}

// Adjust reader speed
function adjustReaderSpeed(change) {
  const newSpeed = Math.max(50, Math.min(500, readerSettings.speed + change));
  readerSettings.speed = newSpeed;
  
  // Save to storage
  chrome.storage.local.set({ readerSettings });
  
  // Update modal slider if exists
  const modalSpeedSlider = document.getElementById('a11y-reader-speed-slider');
  const modalSpeedLabel = document.getElementById('a11y-reader-speed-label');
  if (modalSpeedSlider) modalSpeedSlider.value = newSpeed;
  if (modalSpeedLabel) modalSpeedLabel.textContent = `Speed: ${newSpeed} WPM`;
  
  // Update popup if open
  notifyPopupReaderStatus(true);
  
  // Restart reading with new speed if active
  if (readerIsActive && !readerIsPaused) {
    clearTimeout(readerInterval);
    displayNextWord();
  }
}

// Adjust reader font size
function adjustReaderFontSize(change) {
  const newSize = Math.max(24, Math.min(120, readerSettings.fontSize + change));
  readerSettings.fontSize = newSize;
  
  // Save to storage
  chrome.storage.local.set({ readerSettings });
  
  // Update display immediately
  const wordDisplay = document.getElementById('a11y-reader-word');
  if (wordDisplay) {
    wordDisplay.style.fontSize = `${newSize}px`;
  }
  
  // Update modal slider if exists
  const modalFontSizeSlider = document.getElementById('a11y-reader-fontsize-slider');
  const modalFontSizeLabel = document.getElementById('a11y-reader-fontsize-label');
  if (modalFontSizeSlider) modalFontSizeSlider.value = newSize;
  if (modalFontSizeLabel) modalFontSizeLabel.textContent = `Text Size: ${newSize}px`;
  
  // Update popup if open
  notifyPopupReaderStatus(true);
}

// Cleanup text highlighting
function cleanupTextHighlighting() {
  if (highlightOverlay) {
    highlightOverlay.remove();
    highlightOverlay = null;
  }
  
  if (readerModal) {
    readerModal.remove();
    readerModal = null;
  }
  
  if (readerControls) {
    readerControls.remove();
    readerControls = null;
  }
  
  stopReader();
  shiftPressed = false;
  highlightedElement = null;
  
  // Remove event listeners would require storing references, 
  // but for simplicity, we'll just check features.textHighlight in handlers
}

// ============================================
// HIGH CONTRAST MODE
// ============================================

// Initialize high contrast mode
function initializeHighContrast() {
  if (features.highContrast) {
    applyHighContrast();
  }
}

// Apply high contrast styles
function applyHighContrast() {
  if (!features.highContrast) return;
  
  // Remove existing high contrast style if any
  removeHighContrast();
  
  const style = document.createElement('style');
  style.id = 'a11y-high-contrast';
  style.textContent = `
    * {
      background: #000 !important;
      color: #FFF !important;
      border-color: #FFF !important;
    }
    
    a, a * {
      color: #FFFF00 !important;
      text-decoration: underline !important;
    }
    
    a:visited, a:visited * {
      color: #FF00FF !important;
    }
    
    a:hover, a:hover * {
      color: #00FFFF !important;
    }
    
    button, input[type="button"], input[type="submit"], input[type="reset"] {
      background: #000 !important;
      color: #FFF !important;
      border: 2px solid #FFF !important;
    }
    
    button:hover, input[type="button"]:hover, 
    input[type="submit"]:hover, input[type="reset"]:hover {
      background: #FFF !important;
      color: #000 !important;
    }
    
    input, textarea, select {
      background: #000 !important;
      color: #FFF !important;
      border: 2px solid #FFF !important;
    }
    
    img {
      opacity: 0.8 !important;
      filter: contrast(1.5) !important;
    }
    
    ::selection {
      background: #FFFF00 !important;
      color: #000 !important;
    }
  `;
  
  document.head.appendChild(style);
}

// Remove high contrast styles
function removeHighContrast() {
  const style = document.getElementById('a11y-high-contrast');
  if (style) {
    style.remove();
  }
}

