// services/comparisonService.js
// Multi-platform product comparison service

import { fetchProductByUrl, searchProducts } from './apiService';
import { parseProductUrl } from './productService';

// Compare same product across multiple platforms
export const compareProductAcrossPlatforms = async (productUrl) => {
  try {
    console.log('Comparing product across platforms:', productUrl);
    
    // Parse the URL to get product info
    const { productId, platform: sourcePlatform } = parseProductUrl(productUrl);
    
    if (!productId) {
      throw new Error('Could not extract product information from URL');
    }
    
    // Fetch the original product
    const originalProduct = await fetchProductByUrl(productUrl);
    
    if (!originalProduct || !originalProduct.title) {
      throw new Error('Could not fetch product details');
    }
    
    // Extract product name/keywords for searching
    const productName = extractProductName(originalProduct.title);
    
    // Search for same product on all platforms in parallel
    const [amazonResults, flipkartResults, myntraResults] = await Promise.allSettled([
      searchProducts(productName, 'amazon').catch(() => ({ Amazon: [] })),
      searchProducts(productName, 'flipkart').catch(() => ({ Flipkart: [] })),
      searchProducts(productName, 'myntra').catch(() => ({ Myntra: [] }))
    ]);
    
    // Extract results
    const amazon = amazonResults.status === 'fulfilled' ? (amazonResults.value.Amazon || []) : [];
    const flipkart = flipkartResults.status === 'fulfilled' ? (flipkartResults.value.Flipkart || []) : [];
    const myntra = myntraResults.status === 'fulfilled' ? (myntraResults.value.Myntra || []) : [];
    
    // Find best matches (products with similar titles/prices)
    const comparison = {
      original: originalProduct,
      platforms: {
        amazon: findBestMatch(amazon, originalProduct),
        flipkart: findBestMatch(flipkart, originalProduct),
        myntra: findBestMatch(myntra, originalProduct)
      }
    };
    
    // Determine best platform
    comparison.bestPlatform = determineBestPlatform(comparison.platforms);
    
    return comparison;
  } catch (error) {
    console.error('Error comparing products:', error);
    throw error;
  }
};

// Extract product name from title
const extractProductName = (title) => {
  // Remove common words and extract key product name
  const words = title.split(' ');
  const importantWords = words.filter(word => 
    word.length > 3 && 
    !['with', 'and', 'the', 'for', 'from', 'this', 'that'].includes(word.toLowerCase())
  );
  
  return importantWords.slice(0, 5).join(' ');
};

// Find best matching product from search results
const findBestMatch = (results, originalProduct) => {
  if (!results || results.length === 0) return null;
  
  // Score each result based on similarity
  const scoredResults = results.map(product => ({
    product,
    score: calculateSimilarityScore(product, originalProduct)
  }));
  
  // Sort by score and return best match
  scoredResults.sort((a, b) => b.score - a.score);
  
  const bestMatch = scoredResults[0];
  
  // Only return if similarity is above threshold
  if (bestMatch && bestMatch.score > 0.3) {
    return {
      ...bestMatch.product,
      similarityScore: bestMatch.score
    };
  }
  
  return null;
};

// Calculate similarity score between two products
const calculateSimilarityScore = (product1, product2) => {
  let score = 0;
  
  // Title similarity (40% weight)
  const titleSimilarity = calculateTextSimilarity(
    product1.title?.toLowerCase() || '',
    product2.title?.toLowerCase() || ''
  );
  score += titleSimilarity * 0.4;
  
  // Price similarity (30% weight) - products with similar prices are likely the same
  if (product1.currentPrice && product2.currentPrice) {
    const priceDiff = Math.abs(product1.currentPrice - product2.currentPrice);
    const priceSimilarity = 1 - Math.min(priceDiff / Math.max(product1.currentPrice, product2.currentPrice), 1);
    score += priceSimilarity * 0.3;
  }
  
  // Brand similarity (20% weight)
  if (product1.brand && product2.brand) {
    if (product1.brand.toLowerCase() === product2.brand.toLowerCase()) {
      score += 0.2;
    }
  }
  
  // Image similarity (10% weight) - simplified check
  if (product1.image && product2.image) {
    // Basic check - in real implementation, use image comparison
    score += 0.1;
  }
  
  return score;
};

// Simple text similarity (Jaccard similarity)
const calculateTextSimilarity = (text1, text2) => {
  const words1 = new Set(text1.split(/\s+/));
  const words2 = new Set(text2.split(/\s+/));
  
  const intersection = new Set([...words1].filter(x => words2.has(x)));
  const union = new Set([...words1, ...words2]);
  
  return intersection.size / union.size;
};

// Determine best platform based on comparison
const determineBestPlatform = (platforms) => {
  const scores = {};
  
  Object.keys(platforms).forEach(platform => {
    const product = platforms[platform];
    if (!product) {
      scores[platform] = 0;
      return;
    }
    
    let score = 0;
    
    // Price score (40% weight) - lower is better
    if (product.currentPrice) {
      const priceScore = 100 - (product.currentPrice / 10000); // Normalize
      score += priceScore * 0.4;
    }
    
    // Discount score (20% weight)
    if (product.mrp && product.currentPrice) {
      const discount = ((product.mrp - product.currentPrice) / product.mrp) * 100;
      score += discount * 0.2;
    }
    
    // Rating score (20% weight)
    if (product.rating) {
      score += product.rating * 4 * 0.2; // Convert 5-star to 100 scale
    }
    
    // Deal score (20% weight)
    if (product.dealScore) {
      score += product.dealScore * 0.2;
    }
    
    scores[platform] = score;
  });
  
  // Find platform with highest score
  const bestPlatform = Object.keys(scores).reduce((a, b) => 
    scores[a] > scores[b] ? a : b
  );
  
  return {
    platform: bestPlatform,
    score: scores[bestPlatform],
    reason: generateRecommendationReason(platforms[bestPlatform], bestPlatform)
  };
};

// Generate recommendation reason
const generateRecommendationReason = (product, platform) => {
  if (!product) return 'Product not available on this platform';
  
  const reasons = [];
  
  if (product.dealScore >= 80) {
    reasons.push('Excellent deal');
  }
  
  if (product.rating >= 4.5) {
    reasons.push('High ratings');
  }
  
  if (product.currentPrice) {
    reasons.push(`Best price: ₹${product.currentPrice.toLocaleString()}`);
  }
  
  return reasons.join(' • ') || 'Good option';
};
