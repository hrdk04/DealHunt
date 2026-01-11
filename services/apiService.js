// services/apiService.js
import { Platform } from 'react-native';

// Get API URL based on environment
const getApiUrl = () => {
  if (__DEV__) {
    // ⚠️ IMPORTANT: Replace with YOUR computer's local IP address
    // Find it using: ipconfig (Windows) or ifconfig (Mac/Linux)
    const LOCAL_IP = '10.66.5.203'; // <-- CHANGE THIS TO YOUR IP
    
    if (Platform.OS === 'android') {
      // For Android Emulator, use 10.0.2.2
      // For Physical Android device, use your computer's IP
      // return 'http://10.0.2.2:3001/api';  // Emulator only
      return `http://${LOCAL_IP}:3001/api`;  // Physical device
    } else if (Platform.OS === 'ios') {
      // For iOS Simulator, localhost works
      // For Physical iOS device, use your computer's IP
      return `http://${LOCAL_IP}:3001/api`;
    } else {
      // Web
      return 'http://localhost:3001/api';
    }
  }
  // Production URL
  return 'https://your-api.com/api';
};

const API_URL = getApiUrl();
const REQUEST_TIMEOUT = 30000; // Increased to 30 seconds

console.log('[API] Using URL:', API_URL);

// Create abort controller with timeout
const createTimeoutController = (timeout = REQUEST_TIMEOUT) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  return { controller, timeoutId };
};

// Fetch product by URL
export const fetchProductByUrl = async (url, retries = 2) => {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const { controller, timeoutId } = createTimeoutController();

    try {
      console.log(`[API] Fetching product (attempt ${attempt + 1}):`, url.substring(0, 50));

      const response = await fetch(
        `${API_URL}/products?url=${encodeURIComponent(url)}`,
        {
          method: 'GET',
          headers: { 
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          signal: controller.signal,
        }
      );

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.error || `HTTP ${response.status}`);
      }

      const product = await response.json();
      
      if (!product || (!product.title && !product.currentPrice)) {
        throw new Error('Invalid product data received');
      }

      console.log('[API] Product fetched:', product.title?.substring(0, 40));
      return product;
    } catch (error) {
      clearTimeout(timeoutId);
      lastError = error;

      if (error.name === 'AbortError') {
        lastError = new Error('Request timeout. Server took too long to respond.');
      }

      console.error(`[API] Attempt ${attempt + 1} failed:`, error.message);

      if (attempt < retries) {
        await new Promise(r => setTimeout(r, 1500 * (attempt + 1)));
      }
    }
  }

  throw lastError;
};

// Search products
export const searchProducts = async (query, platform = null) => {
  const { controller, timeoutId } = createTimeoutController(35000);

  try {
    let endpoint = `${API_URL}/search?query=${encodeURIComponent(query)}`;
    if (platform) {
      endpoint += `&platform=${platform.toLowerCase()}`;
    }

    console.log('[API] Searching:', query, platform || 'all');

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { 
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Search failed: HTTP ${response.status}`);
    }

    const results = await response.json();
    console.log('[API] Search results:', {
      Amazon: results.Amazon?.length || 0,
      Flipkart: results.Flipkart?.length || 0
    });

    return results;
  } catch (error) {
    clearTimeout(timeoutId);
    console.error('[API] Search error:', error.message);
    return { Amazon: [], Flipkart: [] };
  }
};

// Get trending products
export const getTrendingByPlatform = async () => {
  const { controller, timeoutId } = createTimeoutController(45000); // 45 seconds for trending

  try {
    console.log('[API] Fetching trending from:', `${API_URL}/trending`);

    const response = await fetch(`${API_URL}/trending`, {
      method: 'GET',
      headers: { 
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    
    const trending = {
      Amazon: data.Amazon || [],
      Flipkart: data.Flipkart || []
    };

    console.log('[API] Trending fetched:', {
      Amazon: trending.Amazon.length,
      Flipkart: trending.Flipkart.length
    });

    return trending;
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (error.name === 'AbortError') {
      console.error('[API] Trending timeout - server taking too long');
    } else {
      console.error('[API] Trending error:', error.message);
    }
    
    return { Amazon: [], Flipkart: [] };
  }
};

// Refresh trending (clear cache)
export const refreshTrending = async () => {
  try {
    const response = await fetch(`${API_URL}/trending/refresh`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });

    if (!response.ok) {
      throw new Error('Refresh failed');
    }

    return await response.json();
  } catch (error) {
    console.error('[API] Refresh error:', error.message);
    throw error;
  }
};

// Test API connection
export const testConnection = async () => {
  try {
    console.log('[API] Testing connection to:', API_URL.replace('/api', ''));
    
    const response = await fetch(API_URL.replace('/api', ''), {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('[API] Connection successful:', data.message);
      return true;
    }
    return false;
  } catch (error) {
    console.error('[API] Connection test failed:', error.message);
    return false;
  }
};

// For backward compatibility
export const getTrendingByBrand = getTrendingByPlatform;