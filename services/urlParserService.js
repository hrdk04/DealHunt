// services/urlParserService.js
// Unified URL parsing service

// Parse product URL to extract ID and platform
export const parseProductUrl = (url) => {
  if (!url || typeof url !== 'string') {
    return { productId: '', platform: '' };
  }

  try {
    // Clean URL
    let cleanUrl = url.trim();
    if (!cleanUrl.startsWith('http')) {
      cleanUrl = 'https://' + cleanUrl;
    }

    const urlLower = cleanUrl.toLowerCase();
    let productId = '';
    let platform = '';

    // Amazon detection
    if (urlLower.includes('amazon.in') || urlLower.includes('amazon.com')) {
      platform = 'amazon';
      
      // Multiple ASIN patterns
      const patterns = [
        /\/dp\/([A-Z0-9]{10})/i,
        /\/gp\/product\/([A-Z0-9]{10})/i,
        /\/product\/([A-Z0-9]{10})/i,
        /asin=([A-Z0-9]{10})/i,
        /\/([A-Z0-9]{10})(?:\/|\?|$)/i
      ];

      for (const pattern of patterns) {
        const match = cleanUrl.match(pattern);
        if (match && match[1]) {
          productId = match[1].toUpperCase();
          break;
        }
      }
    }
    // Flipkart detection
    else if (urlLower.includes('flipkart.com')) {
      platform = 'flipkart';
      
      const patterns = [
        /\/p\/([a-zA-Z0-9]+)/i,
        /pid=([a-zA-Z0-9]+)/i,
        /productId=([a-zA-Z0-9]+)/i
      ];

      for (const pattern of patterns) {
        const match = cleanUrl.match(pattern);
        if (match && match[1]) {
          productId = match[1];
          break;
        }
      }
    }
    // Myntra detection
    else if (urlLower.includes('myntra.com')) {
      platform = 'myntra';
      const match = cleanUrl.match(/\/(\d+)\/buy/i) || cleanUrl.match(/\/(\d+)$/i);
      if (match) productId = match[1];
    }

    console.log(`[Parser] URL: ${url.substring(0, 50)}... -> Platform: ${platform}, ID: ${productId}`);
    
    return { productId, platform };
  } catch (error) {
    console.error('[Parser] Error:', error.message);
    return { productId: '', platform: '' };
  }
};

// Validate if URL is supported
export const isValidProductUrl = (url) => {
  const { productId, platform } = parseProductUrl(url);
  return !!(productId && platform);
};

// Get platform from URL
export const getPlatformFromUrl = (url) => {
  const { platform } = parseProductUrl(url);
  return platform;
};

// Build product URL from ID and platform
export const buildProductUrl = (productId, platform) => {
  switch (platform?.toLowerCase()) {
    case 'amazon':
      return `https://www.amazon.in/dp/${productId}`;
    case 'flipkart':
      return `https://www.flipkart.com/product/p/${productId}`;
    case 'myntra':
      return `https://www.myntra.com/${productId}/buy`;
    default:
      return '';
  }
};