// backend/src/routes/trending.js
const express = require('express');
const router = express.Router();
const { getTrendingProducts, clearCache } = require('../utils/scraper');

// GET /api/trending
router.get('/', async (req, res) => {
  try {
    const startTime = Date.now();
    const trending = await getTrendingProducts();
    const duration = Date.now() - startTime;

    console.log(`Trending API responded in ${duration}ms`);

    // Return real data only (no fallback)
    res.json({
      Amazon: trending.Amazon || [],
      Flipkart: trending.Flipkart || [],
      meta: {
        amazonCount: trending.Amazon?.length || 0,
        flipkartCount: trending.Flipkart?.length || 0,
        fetchTime: duration
      }
    });
  } catch (error) {
    console.error('Trending route error:', error.message);
    res.status(500).json({ 
      error: 'Failed to fetch trending products',
      message: error.message,
      Amazon: [],
      Flipkart: []
    });
  }
});

// GET /api/trending/refresh - Force refresh
router.get('/refresh', async (req, res) => {
  try {
    clearCache();
    const trending = await getTrendingProducts();
    
    res.json({
      message: 'Cache cleared and data refreshed',
      Amazon: trending.Amazon || [],
      Flipkart: trending.Flipkart || []
    });
  } catch (error) {
    console.error('Trending refresh error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;