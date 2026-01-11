// services/productService.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchProductByUrl } from './apiService';
import { parseProductUrl as parseUrl } from './urlParserService';

// Re-export parseProductUrl for backward compatibility
export const parseProductUrl = parseUrl;

// Storage keys
const STORAGE_KEYS = {
  WISHLIST: 'dealhunt_wishlist',
  USER: 'dealhunt_user'
};

// Get current user (guest mode - no auth required)
export const getCurrentUser = () => {
  return {
    uid: 'guest_user',
    email: 'guest@dealhunt.app',
    displayName: 'Guest User'
  };
};

// Get product by ID
export const getProductById = async (id) => {
  try {
    // First check if we have it cached in wishlist
    const wishlist = await getTrackedProducts();
    const cached = wishlist.find(p => p.id === id);
    if (cached) {
      console.log('[ProductService] Found in cache:', id);
      return cached;
    }

    // Build URL and fetch from API
    const isAmazonASIN = /^[A-Z0-9]{10}$/i.test(id);
    const url = isAmazonASIN
      ? `https://www.amazon.in/dp/${id}`
      : `https://www.flipkart.com/product/p/${id}`;

    console.log('[ProductService] Fetching by ID:', id);
    return await fetchProductByUrl(url);
  } catch (error) {
    console.error('[ProductService] getProductById error:', error.message);
    throw error;
  }
};

// Get product with full details
export const getProductWithFullDetails = async (url) => {
  try {
    console.log('[ProductService] Fetching full details:', url);
    
    const product = await fetchProductByUrl(url);
    
    // Add best time to buy calculation
    const bestTimeToBuy = calculateBestTimeToBuy(product);
    
    return {
      ...product,
      bestTimeToBuy
    };
  } catch (error) {
    console.error('[ProductService] getProductWithFullDetails error:', error.message);
    throw error;
  }
};

// Calculate best time to buy
const calculateBestTimeToBuy = (product) => {
  if (!product || !product.currentPrice) {
    return { recommendation: 'UNKNOWN', reason: 'No data available', confidence: 0 };
  }

  const { currentPrice, mrp, lowestPrice, avgPrice } = product;
  const discount = mrp > 0 ? ((mrp - currentPrice) / mrp) * 100 : 0;
  
  let recommendation = 'WAIT';
  let reason = '';
  let confidence = 50;

  if (lowestPrice && currentPrice <= lowestPrice * 1.02) {
    recommendation = 'BUY_NOW';
    reason = 'Price is at or near the lowest recorded!';
    confidence = 90;
  } else if (discount >= 30) {
    recommendation = 'BUY_NOW';
    reason = `Great discount of ${Math.round(discount)}%!`;
    confidence = 80;
  } else if (avgPrice && currentPrice < avgPrice * 0.95) {
    recommendation = 'CONSIDER';
    reason = 'Price is below average. Good time to consider.';
    confidence = 65;
  } else if (discount >= 15) {
    recommendation = 'CONSIDER';
    reason = `Decent discount of ${Math.round(discount)}%.`;
    confidence = 55;
  } else {
    recommendation = 'WAIT';
    reason = 'Wait for a better deal. Price is above average.';
    confidence = 40;
  }

  return { recommendation, reason, confidence };
};

// Track product (add to wishlist)
export const trackProduct = async (product) => {
  try {
    const wishlistJson = await AsyncStorage.getItem(STORAGE_KEYS.WISHLIST);
    const wishlist = wishlistJson ? JSON.parse(wishlistJson) : [];

    // Check if already exists
    const existingIndex = wishlist.findIndex(p => p.id === product.id);
    
    const productData = {
      id: product.id,
      title: product.title,
      image: product.image,
      currentPrice: product.currentPrice,
      mrp: product.mrp,
      platform: product.platform,
      url: product.url,
      dealScore: product.dealScore,
      rating: product.rating,
      addedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (existingIndex >= 0) {
      wishlist[existingIndex] = { ...wishlist[existingIndex], ...productData, updatedAt: new Date().toISOString() };
    } else {
      wishlist.push(productData);
    }

    await AsyncStorage.setItem(STORAGE_KEYS.WISHLIST, JSON.stringify(wishlist));
    console.log('[ProductService] Product tracked:', product.id);
    return true;
  } catch (error) {
    console.error('[ProductService] trackProduct error:', error.message);
    throw error;
  }
};

// Get tracked products (wishlist)
export const getTrackedProducts = async () => {
  try {
    const wishlistJson = await AsyncStorage.getItem(STORAGE_KEYS.WISHLIST);
    const wishlist = wishlistJson ? JSON.parse(wishlistJson) : [];
    return wishlist;
  } catch (error) {
    console.error('[ProductService] getTrackedProducts error:', error.message);
    return [];
  }
};

// Untrack product (remove from wishlist)
export const untrackProduct = async (productId) => {
  try {
    const wishlistJson = await AsyncStorage.getItem(STORAGE_KEYS.WISHLIST);
    const wishlist = wishlistJson ? JSON.parse(wishlistJson) : [];
    
    const filtered = wishlist.filter(p => p.id !== productId);
    await AsyncStorage.setItem(STORAGE_KEYS.WISHLIST, JSON.stringify(filtered));
    
    console.log('[ProductService] Product untracked:', productId);
    return true;
  } catch (error) {
    console.error('[ProductService] untrackProduct error:', error.message);
    throw error;
  }
};

// Check if product is tracked
export const isProductTracked = async (productId) => {
  try {
    const wishlist = await getTrackedProducts();
    return wishlist.some(p => p.id === productId);
  } catch {
    return false;
  }
};