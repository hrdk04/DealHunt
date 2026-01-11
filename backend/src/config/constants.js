// backend/src/config/constants.js
// User agents for rotation - more diverse for better scraping
const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:122.0) Gecko/20100101 Firefox/122.0',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'
];

// Platform colors
const PLATFORM_COLORS = {
  amazon: '#FF9900',
  flipkart: '#2874F0',
  myntra: '#FF3F6C',
  ajio: '#4A4A4A',
  meesho: '#570D50',
  snapdeal: '#E40046'
};

// Cache TTL in seconds - optimized for faster updates
const CACHE_TTL = {
  product: 4 * 60 * 60,      // 4 hours
  trending: 30 * 60,          // 30 minutes
  search: 15 * 60             // 15 minutes
};

// Scraping configuration
const SCRAPE_CONFIG = {
  timeout: 10000,             // 10 seconds max
  retries: 2,
  delayMin: 100,
  delayMax: 300,
  maxConcurrent: 5            // Max concurrent requests
};

module.exports = {
  USER_AGENTS,
  PLATFORM_COLORS,
  CACHE_TTL,
  SCRAPE_CONFIG
};