// Background service worker for AI-powered accessibility enhancement

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000;
const RATE_LIMIT_DELAY = 2000; // 2 seconds between requests
let lastRequestTime = 0;
let requestQueue = [];

// Initialize extension
chrome.runtime.onInstalled.addListener(() => {
  console.log('AI Accessibility Enhancer installed');
});

// Handle messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'analyzePage') {
    handlePageAnalysis(request.data, sendResponse);
    return true; // Keep channel open for async response
  }
  return false;
});

// Handle page analysis request
async function handlePageAnalysis(pageData, sendResponse) {
  try {
    // Check if extension is enabled
    const settings = await chrome.storage.local.get(['enabled', 'apiKey', 'features', 'aiFeatureMode']);
    if (settings.enabled === false) {
      sendResponse({ success: false, error: 'Extension is disabled' });
      return;
    }

    // Check if AI feature mode is enabled
    if (!settings.aiFeatureMode) {
      sendResponse({ success: false, error: 'AI Feature Mode is not enabled' });
      return;
    }

    // Only require API key if AI feature mode is enabled
    if (!settings.apiKey) {
      sendResponse({ success: false, error: 'OpenAI API key not configured. Please enable AI Feature Mode and add your API key.' });
      return;
    }

    // Get enabled features (default all enabled)
    const defaultFeatures = {
      semanticHTML: true,
      aria: true,
      headings: true,
      altText: true,
      formLabels: true,
      landmarks: true,
      keyboardNav: true
    };
    const features = settings.features || defaultFeatures;

    // Rate limiting
    await throttleRequest();
    // Call OpenAI API with feature flags
    const result = await callOpenAI(settings.apiKey, pageData, features);
    sendResponse({ success: true, data: result });
  } catch (error) {
    console.error('Error analyzing page:', error);
    sendResponse({ 
      success: false, 
      error: error.message || 'Failed to analyze page' 
    });
  }
}

// Throttle requests to avoid rate limiting
async function throttleRequest() {
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;
  
  if (timeSinceLastRequest < RATE_LIMIT_DELAY) {
    await new Promise(resolve => setTimeout(resolve, RATE_LIMIT_DELAY - timeSinceLastRequest));
  }
  
  lastRequestTime = Date.now();
}

// Call OpenAI API with retry logic
async function callOpenAI(apiKey, pageData, features) {
  const prompt = buildAccessibilityPrompt(pageData, features);
  
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(OPENAI_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-5.1',
          messages: [
            {
              role: 'system',
              content: 'You are an expert web accessibility consultant specializing in WCAG 2.1 Level AA compliance and screen reader optimization. Your task is to analyze web page content and provide structured accessibility improvements.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          response_format: { type: 'json_object' },
          temperature: 0.3
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (response.status === 429) {
          // Rate limited - wait longer before retry
          if (attempt < MAX_RETRIES) {
            await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * attempt * 2));
            continue;
          }
        }
        throw new Error(errorData.error?.message || `API error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices[0]?.message?.content;
      
      if (!content) {
        throw new Error('No response from OpenAI');
      }

      const result = JSON.parse(content);
      return result;
    } catch (error) {
      if (attempt === MAX_RETRIES) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * attempt));
    }
  }
}

// Build the accessibility analysis prompt
function buildAccessibilityPrompt(pageData, features) {
  const enabledFeatures = [];
  const instructions = [];
  
  if (features.semanticHTML) {
    enabledFeatures.push('Semantic HTML5 elements');
    instructions.push('1. Converting divs to semantic HTML5 elements (nav, main, article, section, header, footer, aside)');
  }
  
  if (features.aria) {
    enabledFeatures.push('ARIA labels and roles');
    instructions.push('2. Adding appropriate ARIA labels, roles, and properties');
  }
  
  if (features.headings) {
    enabledFeatures.push('Proper heading hierarchy');
    instructions.push('3. Ensuring proper heading hierarchy (h1-h6)');
  }
  
  if (features.altText) {
    enabledFeatures.push('Image alt text');
    instructions.push('4. Generating descriptive alt text for images');
  }
  
  if (features.formLabels) {
    enabledFeatures.push('Form label associations');
    instructions.push('5. Associating form labels with inputs');
  }
  
  if (features.landmarks) {
    enabledFeatures.push('Landmark regions');
    instructions.push('6. Adding skip links and landmark regions');
  }
  
  if (features.keyboardNav) {
    enabledFeatures.push('Keyboard navigation');
    instructions.push('7. Ensuring keyboard navigation support');
  }
  
  instructions.push('8. Maintaining all existing functionality and event handlers');
  
  const focusAreas = instructions.join('\n');
  
  return `Analyze the following web page content and provide accessibility improvements in JSON format.

ENABLED FEATURES: ${enabledFeatures.join(', ') || 'None'}

Page URL: ${pageData.url}
Page Title: ${pageData.title}

HTML Structure:
${pageData.html}

Text Content:
${pageData.textContent}

Images (src and context):
${JSON.stringify(pageData.images, null, 2)}

Forms:
${JSON.stringify(pageData.forms, null, 2)}

Interactive Elements:
${JSON.stringify(pageData.interactive, null, 2)}

Provide a JSON response with the following structure:
{
  "transformations": [
    {
      "selector": "CSS selector or element identifier",
      "action": "replace|modify|add",
      "html": "new/modified HTML",
      "attributes": {
        "aria-label": "descriptive label",
        "role": "semantic role",
        "tabindex": "0 or -1",
        "alt": "for images",
        "id": "unique id if needed"
      },
      "semanticElement": "nav|main|article|section|header|footer|aside|none",
      "headingLevel": 1-6 or null,
      "landmark": true/false
    }
  ],
  "additions": [
    {
      "type": "skip-link|landmark|heading|label",
      "html": "HTML to add",
      "position": "before|after|prepend|append",
      "target": "selector or null"
    }
  ],
  "improvements": [
    {
      "element": "selector",
      "issue": "description of accessibility issue",
      "fix": "description of fix applied"
    }
  ],
  "headingHierarchy": {
    "h1": ["selectors"],
    "h2": ["selectors"],
    "h3": ["selectors"]
  },
  "landmarks": [
    {
      "type": "navigation|main|complementary|banner|contentinfo|search",
      "selector": "element selector"
    }
  ]
}

Focus ONLY on the enabled features:
${focusAreas}

Return only valid JSON, no markdown formatting.`;
}

// Handle storage changes
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.enabled) {
    // Notify all tabs when extension is toggled
    chrome.tabs.query({}, (tabs) => {
      tabs.forEach(tab => {
        chrome.tabs.sendMessage(tab.id, {
          action: 'toggleExtension',
          enabled: changes.enabled.newValue
        }).catch(() => {
          // Tab might not have content script loaded, ignore
        });
      });
    });
  }
});

