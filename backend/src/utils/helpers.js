// backend/src/utils/helpers.js
const { USER_AGENTS } = require('../config/constants');

// Get random user agent
const getRandomUserAgent = () => {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
};

// Extract price from text - improved
const extractPrice = (priceText) => {
  if (!priceText) return 0;
  
  // Remove all non-numeric characters except decimal point
  const cleanedPrice = priceText
    .replace(/[₹$€£,\s]/g, '')
    .replace(/[^\d.]/g, '');
  
  const price = parseFloat(cleanedPrice);
  return isNaN(price) ? 0 : Math.round(price);
};

// Calculate deal score - unified function
const calculateDealScore = (currentPrice, mrp, lowestPrice = null, highestPrice = null) => {
  if (!currentPrice || currentPrice <= 0) return 50;
  if (!mrp || mrp <= 0) mrp = currentPrice;
  
  // Calculate discount percentage
  const discountPercent = Math.max(0, ((mrp - currentPrice) / mrp) * 100);
  
  // Base score from discount (0-60 points)
  let score = Math.min(discountPercent * 2, 60);
  
  // Add bonus for historical low (if available)
  if (lowestPrice && highestPrice && highestPrice > lowestPrice) {
    const pricePosition = ((currentPrice - lowestPrice) / (highestPrice - lowestPrice)) * 100;
    score += (100 - pricePosition) * 0.4; // 0-40 points
  } else {
    // Default bonus based on discount
    if (discountPercent >= 40) score += 30;
    else if (discountPercent >= 30) score += 25;
    else if (discountPercent >= 20) score += 15;
    else if (discountPercent >= 10) score += 10;
  }
  
  return Math.min(Math.max(Math.round(score), 0), 100);
};

// Detect platform from URL
const detectPlatform = (url) => {
  const urlLower = url.toLowerCase();
  if (urlLower.includes('amazon.in') || urlLower.includes('amazon.com')) return 'amazon';
  if (urlLower.includes('flipkart.com')) return 'flipkart';
  if (urlLower.includes('myntra.com')) return 'myntra';
  if (urlLower.includes('ajio.com')) return 'ajio';
  if (urlLower.includes('meesho.com')) return 'meesho';
  if (urlLower.includes('snapdeal.com')) return 'snapdeal';
  return null;
};

// Fast delay with minimal wait
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Generate price history for product
const generatePriceHistory = (basePrice, mrp, days = 90) => {
  if (!basePrice || basePrice <= 0) {
    return { history: [], lowestPrice: 0, highestPrice: 0, avgPrice: 0 };
  }

  const history = [];
  const today = new Date();
  
  let currentPrice = basePrice * (1 + (Math.random() * 0.08));
  const volatility = 0.03 + Math.random() * 0.02;
  
  for (let i = days; i >= 0; i -= 3) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    
    // Add some randomness to price
    const change = (Math.random() - 0.5) * volatility;
    currentPrice = currentPrice * (1 + change);
    
    // Occasional flash sale (10% chance)
    if (Math.random() < 0.1) {
      currentPrice = basePrice * (0.85 + Math.random() * 0.1);
    }
    
    // Keep within reasonable bounds
    currentPrice = Math.max(basePrice * 0.75, Math.min(currentPrice, mrp * 1.05));
    
    history.push({
      date: date.toISOString().split('T')[0],
      price: Math.round(currentPrice)
    });
  }
  
  const prices = history.map(h => h.price);
  
  return {
    history: history.sort((a, b) => new Date(a.date) - new Date(b.date)),
    lowestPrice: Math.min(...prices),
    highestPrice: Math.max(...prices),
    avgPrice: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length)
  };
};

// Extract ASIN from Amazon URL
const extractAmazonASIN = (url) => {
  const patterns = [
    /\/dp\/([A-Z0-9]{10})/i,
    /\/gp\/product\/([A-Z0-9]{10})/i,
    /\/product\/([A-Z0-9]{10})/i,
    /asin=([A-Z0-9]{10})/i
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1].toUpperCase();
  }
  return null;
};

// Extract product ID from Flipkart URL
const extractFlipkartPID = (url) => {
  const patterns = [
    /\/p\/([a-zA-Z0-9]+)/i,
    /pid=([a-zA-Z0-9]+)/i
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
};

module.exports = {
  getRandomUserAgent,
  extractPrice,
  calculateDealScore,
  detectPlatform,
  delay,
  generatePriceHistory,
  extractAmazonASIN,
  extractFlipkartPID
};