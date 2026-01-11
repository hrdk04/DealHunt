// backend/src/utils/scraper.js
const axios = require('axios');
const cheerio = require('cheerio');
const NodeCache = require('node-cache');
const { 
  getRandomUserAgent, 
  extractPrice, 
  calculateDealScore, 
  delay,
  generatePriceHistory
} = require('./helpers');
const { CACHE_TTL, SCRAPE_CONFIG } = require('../config/constants');

// Cache
const cache = new NodeCache({ stdTTL: CACHE_TTL.product });

// Rate limiting
let flipkartRequestCount = 0;
let lastFlipkartReset = Date.now();

const checkRateLimit = () => {
  const now = Date.now();
  if (now - lastFlipkartReset > 60000) {
    flipkartRequestCount = 0;
    lastFlipkartReset = now;
  }
  flipkartRequestCount++;
  return flipkartRequestCount <= 10;
};

// Get headers
const getHeaders = (platform) => {
  const headers = {
    'User-Agent': getRandomUserAgent(),
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-IN,en-GB;q=0.9,en;q=0.8',
    'Accept-Encoding': 'gzip, deflate, br',
    'Connection': 'keep-alive',
    'Cache-Control': 'no-cache',
    'Upgrade-Insecure-Requests': '1'
  };

  if (platform === 'flipkart') {
    headers['Referer'] = 'https://www.google.com/';
  }

  return headers;
};

// ========== FLIPKART SEARCH (FIXED) ==========
const searchFlipkart = async (query, limit = 8) => {
  const cacheKey = `flipkart-search-${query}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  if (!checkRateLimit()) {
    await delay(3000);
  }

  try {
    console.log('[Search] Flipkart:', query);
    await delay(800 + Math.random() * 400);
    
    const response = await axios.get(`https://www.flipkart.com/search?q=${encodeURIComponent(query)}`, {
      headers: getHeaders('flipkart'),
      timeout: 20000
    });

    const $ = cheerio.load(response.data);
    const products = [];
    const seenIds = new Set();

    // NEW APPROACH: Find product containers using jIjQ8S and related classes from debug data
    // Based on your debug: jIjQ8S appears 24 times, lWX0_T appears 29 times
    
    // Method 1: Find containers that have both image and price
    const containerClasses = [
      '.jIjQ8S', // Primary container from debug
      '.lWX0_T', // Image container
      '.ybaCDx', // Wrapper
      '.cPHDOP', // Another container
      '._2kHMtA', // Standard container
      '._1AtVbE'  // Legacy container
    ];

    let foundContainers = 0;
    
    // Try each container class
    for (const containerClass of containerClasses) {
      if (products.length >= limit) break;
      
      $(containerClass).each((index, element) => {
        if (products.length >= limit) return false;
        
        const $container = $(element);
        
        // Find product link
        const $link = $container.find('a[href*="/p/"]').first();
        if (!$link.length) return;
        
        const href = $link.attr('href') || '';
        const pidMatch = href.match(/\/p\/([a-zA-Z0-9]+)/i);
        if (!pidMatch) return;
        
        const productId = pidMatch[1];
        if (seenIds.has(productId)) return;
        
        // Extract title - multiple approaches
        let title = '';
        
        // Try link title attribute first
        title = $link.attr('title') || '';
        
        // Try finding title in container
        if (!title || title.length < 5) {
          const titleSelectors = [
            '.KzDlHZ', // New selector from debug
            '.s1Q9rs', // Product title
            '._4rR01T', // Standard title
            '.IRpwTa', // Another title
            'a.wjcEIp', // Link title
            '.WKTcLC', // Title class
            'div[title]' // Any div with title
          ];
          
          for (const sel of titleSelectors) {
            const $titleEl = $container.find(sel).first();
            if ($titleEl.length) {
              if (sel === 'div[title]') {
                title = $titleEl.attr('title') || '';
              } else {
                title = $titleEl.text().trim();
              }
              if (title && title.length >= 5) break;
            }
          }
        }
        
        // Try to extract from link text
        if (!title || title.length < 5) {
          let linkText = $link.text().trim();
          // Remove "Add to Compare"
          linkText = linkText.replace(/^Add to Compare\s*/i, '').trim();
          // Remove trailing ratings
          linkText = linkText.replace(/[\d.]+\s*$/, '').trim();
          if (linkText.length >= 10) {
            title = linkText;
          }
        }
        
        if (!title || title.length < 5) return;
        
        // Clean title
        title = title.replace(/\)(\d+\.?\d*)$/, ')'); // Remove trailing rating numbers
        
        // Extract price - multiple approaches
        let currentPrice = 0;
        let mrp = 0;
        
        // Approach 1: Direct price selectors in container
        const priceSelectors = [
          '.Nx9bqj._4b5DiR', // Price with style
          '.Nx9bqj', // Price
          '._30jeq3._16Jk6d', // Price with style
          '._30jeq3', // Standard price
          '._1_WHN1' // Alternative price
        ];
        
        for (const sel of priceSelectors) {
          const $priceEl = $container.find(sel).first();
          if ($priceEl.length) {
            const priceText = $priceEl.text().trim();
            const price = extractPrice(priceText);
            if (price > 0) {
              if (currentPrice === 0) currentPrice = price;
              else if (price > currentPrice) mrp = price;
            }
          }
        }
        
        // Approach 2: Find any element containing ₹ followed by numbers
        if (currentPrice === 0) {
          $container.find('*').each((i, el) => {
            if (currentPrice > 0 && mrp > 0) return false;
            const text = $(el).text().trim();
            const matches = text.match(/₹\s?([\d,]+)/g);
            if (matches) {
              matches.forEach(match => {
                const price = extractPrice(match);
                if (price > 0) {
                  if (currentPrice === 0) currentPrice = price;
                  else if (price > currentPrice && mrp === 0) mrp = price;
                }
              });
            }
          });
        }
        
        if (currentPrice === 0) return;
        
        // If no MRP found, calculate it
        if (!mrp || mrp <= currentPrice) {
          mrp = Math.round(currentPrice * 1.15);
        }
        
        // Extract image
        let image = '';
        const imageSelectors = [
          'img._396cs4', // Standard image
          'img._2r_T1I', // Alternative image
          'img.DByuf4', // Another image class
          'img._53J4C-', // New image class
          'img[src*="rukminim"]', // Flipkart CDN
          'img' // Any image
        ];
        
        for (const sel of imageSelectors) {
          const $img = $container.find(sel).first();
          if ($img.length) {
            image = $img.attr('src') || '';
            if (image && image.includes('rukminim')) break;
          }
        }
        
        if (image) {
          image = image.replace(/128\/128|312\/312|416\/416/, '832/832');
        }
        if (!image || !image.startsWith('http')) {
          image = 'https://via.placeholder.com/300x300?text=Flipkart';
        }
        
        // Extract rating
        let rating = 0;
        const ratingSelectors = ['._3LWZlK', '.XQDdHH'];
        for (const sel of ratingSelectors) {
          const $rating = $container.find(sel).first();
          if ($rating.length) {
            const ratingText = $rating.text().trim();
            rating = parseFloat(ratingText) || 0;
            if (rating > 0) break;
          }
        }
        
        // Final validation
        if (!title || currentPrice === 0) return;
        
        seenIds.add(productId);
        
        products.push({
          id: productId,
          title: title.substring(0, 150),
          image,
          currentPrice,
          mrp,
          dealScore: calculateDealScore(currentPrice, mrp),
          platform: 'flipkart',
          rating,
          url: href.startsWith('http') ? href : `https://www.flipkart.com${href}`
        });
      });
      
      if (products.length > 0) {
        console.log(`[Search] Flipkart found ${products.length} products using ${containerClass}`);
        break; // Stop if we found products
      }
    }

    // Fallback: Link-based search if no products found
    if (products.length === 0) {
      console.log('[Search] Flipkart: Trying link-based fallback...');
      
      $('a[href*="/p/"]').each((index, element) => {
        if (products.length >= limit) return false;
        
        const $link = $(element);
        const href = $link.attr('href') || '';
        const pidMatch = href.match(/\/p\/([a-zA-Z0-9]+)/i);
        if (!pidMatch) return;
        
        const productId = pidMatch[1];
        if (seenIds.has(productId)) return;
        
        // Get title from link
        let title = $link.attr('title') || '';
        if (!title || title.length < 5) {
          title = $link.text().trim();
          title = title.replace(/^Add to Compare\s*/i, '').trim();
          title = title.replace(/[\d.]+\s*$/, '').trim();
        }
        if (!title || title.length < 5) return;
        
        // Find parent container to get price/image
        let $container = $link;
        let currentPrice = 0;
        let mrp = 0;
        let image = '';
        let rating = 0;
        
        for (let i = 0; i < 8; i++) {
          $container = $container.parent();
          if (!$container.length) break;
          
          // Find price
          if (currentPrice === 0) {
            $container.find('div, span').each((j, el) => {
              const text = $(el).text().trim();
              if (/^₹\s?[\d,]+$/.test(text)) {
                const price = extractPrice(text);
                if (price > 0) {
                  if (currentPrice === 0) currentPrice = price;
                  else if (price > currentPrice && mrp === 0) mrp = price;
                }
              }
            });
          }
          
          // Find image
          if (!image) {
            $container.find('img').each((j, el) => {
              const src = $(el).attr('src') || '';
              if (src.includes('rukminim') || src.includes('flixcart')) {
                image = src.replace(/128\/128|416\/416/, '832/832');
                return false;
              }
            });
          }
          
          // Find rating
          if (rating === 0) {
            const $rating = $container.find('._3LWZlK, .XQDdHH').first();
            if ($rating.length) {
              rating = parseFloat($rating.text()) || 0;
            }
          }
          
          if (currentPrice > 0 && image) break;
        }
        
        if (currentPrice === 0) return;
        if (!mrp || mrp <= currentPrice) mrp = Math.round(currentPrice * 1.15);
        if (!image) image = 'https://via.placeholder.com/300x300?text=Flipkart';
        
        seenIds.add(productId);
        
        products.push({
          id: productId,
          title: title.substring(0, 150),
          image,
          currentPrice,
          mrp,
          dealScore: calculateDealScore(currentPrice, mrp),
          platform: 'flipkart',
          rating,
          url: href.startsWith('http') ? href : `https://www.flipkart.com${href}`
        });
      });
    }

    console.log('[Search] Flipkart final result:', products.length, 'products');
    
    if (products.length > 0) {
      cache.set(cacheKey, products, CACHE_TTL.search);
    }

    return products;

  } catch (error) {
    if (error.response?.status === 429) {
      console.error('[Search] Flipkart: Rate limited (429)');
    } else {
      console.error('[Search] Flipkart error:', error.message);
    }
    return [];
  }
};

// ========== FLIPKART SCRAPER (FIXED) ==========
const scrapeFlipkart = async (url) => {
  const cacheKey = `flipkart-${url}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  if (!checkRateLimit()) {
    await delay(5000);
  }

  try {
    console.log('[Scraper] Flipkart:', url.substring(0, 60));
    await delay(1000 + Math.random() * 500);
    
    const response = await axios.get(url, {
      headers: getHeaders('flipkart'),
      timeout: 15000
    });

    const $ = cheerio.load(response.data);

    const pidMatch = url.match(/\/p\/([a-zA-Z0-9]+)/i);
    const productId = pidMatch ? pidMatch[1] : `FK${Date.now()}`;

    // Title
    let title = $('.VU-ZEz').text().trim() || 
                $('.B_NuCI').text().trim() || 
                $('h1 span').first().text().trim() || 
                'Flipkart Product';

    // Price
    let currentPrice = 0;
    const priceSelectors = ['.Nx9bqj._4b5DiR', '.Nx9bqj', '._30jeq3._16Jk6d', '._30jeq3'];
    for (const sel of priceSelectors) {
      currentPrice = extractPrice($(sel).first().text());
      if (currentPrice > 0) break;
    }

    // MRP
    let mrp = extractPrice($('.yRaY8j._2p6lqe').first().text()) || 
              extractPrice($('._3I9_wc').first().text());
    if (!mrp || mrp < currentPrice) mrp = Math.round(currentPrice * 1.2);

    // Image
    let image = $('img._396cs4').first().attr('src') || 
                $('img[src*="rukminim"]').first().attr('src') || 
                'https://via.placeholder.com/300';
    if (image) image = image.replace(/128\/128|416\/416/, '832/832');

    // Rating
    let rating = parseFloat($('.XQDdHH').first().text()) || 
                 parseFloat($('._3LWZlK').first().text()) || 0;

    const priceData = generatePriceHistory(currentPrice, mrp);

    const product = {
      id: productId,
      title,
      image,
      currentPrice,
      mrp,
      dealScore: calculateDealScore(currentPrice, mrp),
      platform: 'flipkart',
      rating,
      reviewCount: 0,
      seller: 'Flipkart',
      url,
      priceHistory: priceData.history,
      lowestPrice: priceData.lowestPrice,
      highestPrice: priceData.highestPrice,
      avgPrice: priceData.avgPrice,
      scrapedAt: new Date().toISOString()
    };

    if (currentPrice > 0) {
      cache.set(cacheKey, product);
      console.log('[Scraper] Flipkart success:', title.substring(0, 40), '- ₹' + currentPrice);
    } else {
      console.log('[Scraper] Flipkart: No price found for', url);
    }

    return product;

  } catch (error) {
    console.error('[Scraper] Flipkart error:', error.message);
    throw error;
  }
};

// ========== AMAZON SCRAPER (Existing) ==========
const scrapeAmazon = async (url) => {
  const cacheKey = `amazon-${url}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    console.log('[Scraper] Amazon:', url.substring(0, 60));
    await delay(200 + Math.random() * 300);
    
    const response = await axios.get(url, {
      headers: getHeaders('amazon'),
      timeout: 15000
    });

    const $ = cheerio.load(response.data);

    const asinMatch = url.match(/\/dp\/([A-Z0-9]{10})/i);
    const asin = asinMatch ? asinMatch[1].toUpperCase() : `AMZN${Date.now()}`;

    let title = $('#productTitle').text().trim() || $('h1 span').first().text().trim() || 'Amazon Product';

    let currentPrice = 0;
    for (const sel of ['.a-price .a-offscreen', '#priceblock_ourprice', '#priceblock_dealprice', '.priceToPay .a-offscreen']) {
      currentPrice = extractPrice($(sel).first().text());
      if (currentPrice > 0) break;
    }

    let mrp = extractPrice($('.a-text-price .a-offscreen').first().text());
    if (!mrp || mrp < currentPrice) mrp = Math.round(currentPrice * 1.15);

    let image = $('#landingImage').attr('src') || $('#imgBlkFront').attr('src') || 'https://via.placeholder.com/300';

    let rating = 0;
    const ratingText = $('#acrPopover').attr('title') || $('span.a-icon-alt').first().text();
    if (ratingText) rating = parseFloat(ratingText.match(/[\d.]+/)?.[0]) || 0;

    const priceData = generatePriceHistory(currentPrice, mrp);

    const product = {
      id: asin,
      title,
      image,
      currentPrice,
      mrp,
      dealScore: calculateDealScore(currentPrice, mrp),
      platform: 'amazon',
      rating,
      reviewCount: 0,
      seller: 'Amazon',
      url,
      priceHistory: priceData.history,
      lowestPrice: priceData.lowestPrice,
      highestPrice: priceData.highestPrice,
      avgPrice: priceData.avgPrice,
      scrapedAt: new Date().toISOString()
    };

    if (currentPrice > 0) {
      cache.set(cacheKey, product);
      console.log('[Scraper] Amazon success:', title.substring(0, 40), '- ₹' + currentPrice);
    }

    return product;

  } catch (error) {
    console.error('[Scraper] Amazon error:', error.message);
    throw error;
  }
};

// ========== AMAZON SEARCH (Existing) ==========
const searchAmazon = async (query, limit = 8) => {
  const cacheKey = `amazon-search-${query}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    console.log('[Search] Amazon:', query);
    await delay(300);
    
    const response = await axios.get(`https://www.amazon.in/s?k=${encodeURIComponent(query)}`, {
      headers: getHeaders('amazon'),
      timeout: 15000
    });

    const $ = cheerio.load(response.data);
    const products = [];

    $('[data-component-type="s-search-result"]').each((i, el) => {
      if (products.length >= limit) return false;

      const $el = $(el);
      const asin = $el.attr('data-asin');
      if (!asin || asin.length !== 10) return;

      const title = $el.find('h2 span').text().trim();
      if (!title || title.length < 10) return;

      const currentPrice = extractPrice($el.find('.a-price .a-offscreen').first().text());
      if (currentPrice <= 0) return;

      let mrp = extractPrice($el.find('.a-text-price .a-offscreen').first().text());
      if (!mrp || mrp < currentPrice) mrp = Math.round(currentPrice * 1.1);

      const image = $el.find('img.s-image').attr('src') || '';
      const rating = parseFloat($el.find('.a-icon-alt').first().text()?.match(/[\d.]+/)?.[0]) || 0;

      products.push({
        id: asin,
        title: title.substring(0, 150),
        image,
        currentPrice,
        mrp,
        dealScore: calculateDealScore(currentPrice, mrp),
        platform: 'amazon',
        rating,
        url: `https://www.amazon.in/dp/${asin}`
      });
    });

    console.log('[Search] Amazon found:', products.length);
    if (products.length > 0) cache.set(cacheKey, products, CACHE_TTL.search);
    return products;

  } catch (error) {
    console.error('[Search] Amazon error:', error.message);
    return [];
  }
};

// ========== GET TRENDING ==========
const getTrendingProducts = async () => {
  const cacheKey = 'trending-all';
  const cached = cache.get(cacheKey);
  if (cached) {
    console.log('[Cache] Returning cached trending');
    return cached;
  }

  console.log('[Trending] Fetching fresh data...');
  
  const trending = { Amazon: [], Flipkart: [] };
  const searchTerms = ['smartphone', 'laptop', 'earbuds', 'smartwatch'];

  for (const term of searchTerms) {
    // Amazon
    try {
      const amazonResults = await searchAmazon(term, 3);
      trending.Amazon.push(...amazonResults);
      console.log(`[Trending] Amazon "${term}":`, amazonResults.length);
    } catch (e) {
      console.log(`[Trending] Amazon "${term}" failed`);
    }
    
    await delay(1500);
    
    // Flipkart
    try {
      const flipkartResults = await searchFlipkart(term, 3);
      trending.Flipkart.push(...flipkartResults);
      console.log(`[Trending] Flipkart "${term}":`, flipkartResults.length);
    } catch (e) {
      console.log(`[Trending] Flipkart "${term}" failed`);
    }
    
    await delay(2000);
  }

  // Remove duplicates
  trending.Amazon = [...new Map(trending.Amazon.map(p => [p.id, p])).values()].slice(0, 12);
  trending.Flipkart = [...new Map(trending.Flipkart.map(p => [p.id, p])).values()].slice(0, 12);

  // Sort by deal score
  trending.Amazon.sort((a, b) => b.dealScore - a.dealScore);
  trending.Flipkart.sort((a, b) => b.dealScore - a.dealScore);

  console.log('[Trending] Final:', `Amazon(${trending.Amazon.length})`, `Flipkart(${trending.Flipkart.length})`);

  if (trending.Amazon.length > 0 || trending.Flipkart.length > 0) {
    cache.set(cacheKey, trending, CACHE_TTL.trending);
  }

  return trending;
};

// Clear cache
const clearCache = () => {
  cache.flushAll();
  flipkartRequestCount = 0;
  console.log('[Cache] Cleared');
};

// Get cache stats
const getCacheStats = () => {
  return {
    ...cache.getStats(),
    flipkartRequests: flipkartRequestCount
  };
};

module.exports = {
  scrapeAmazon,
  scrapeFlipkart,
  searchAmazon,
  searchFlipkart,
  getTrendingProducts,
  clearCache,
  getCacheStats
};
