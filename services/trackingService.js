// services/trackingService.js
import { 
  trackProduct as track, 
  untrackProduct as untrack, 
  getTrackedProducts as getTracked,
  isProductTracked as isTracked
} from './productService';

// Track a product
export const trackProduct = async (product) => {
  return await track(product);
};

// Untrack a product
export const untrackProduct = async (productId) => {
  return await untrack(productId);
};

// Get all tracked products
export const getTrackedProducts = async () => {
  return await getTracked();
};

// Check if product is tracked
export const isProductTracked = async (productId) => {
  return await isTracked(productId);
};