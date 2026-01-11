// backend/src/routes/search.js
const express = require('express');
const router = express.Router();
const { searchAmazon, searchFlipkart } = require('../utils/scraper');

// GET /api/search?query=<search_term>&platform=<platform>
router.get('/', async (req, res) => {
  try {
    const { query, platform, limit = 10 } = req.query;

    if (!query) {
      return res.status(400).json({ 
        error: 'Query parameter is required',
        example: '/api/search?query=iphone&platform=amazon'
      });
    }

    const searchLimit = Math.min(parseInt(limit) || 10, 20);
    const results = {};

    if (platform) {
      // Search specific platform
      switch (platform.toLowerCase()) {
        case 'amazon':
          results.Amazon = await searchAmazon(query, searchLimit);
          break;
        case 'flipkart':
          results.Flipkart = await searchFlipkart(query, searchLimit);
          break;
        default:
          return res.status(400).json({ error: `Platform ${platform} not supported` });
      }
    } else {
      // Search all platforms in parallel
      const [amazonResults, flipkartResults] = await Promise.allSettled([
        searchAmazon(query, searchLimit),
        searchFlipkart(query, searchLimit)
      ]);

      results.Amazon = amazonResults.status === 'fulfilled' ? amazonResults.value : [];
      results.Flipkart = flipkartResults.status === 'fulfilled' ? flipkartResults.value : [];
    }

    res.json(results);
  } catch (error) {
    console.error('Search route error:', error.message);
    res.status(500).json({ error: 'Search failed', message: error.message });
  }
});

module.exports = router;