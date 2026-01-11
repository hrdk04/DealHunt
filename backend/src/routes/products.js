const express = require('express');
const router = express.Router();
const { scrapeAmazon, scrapeFlipkart } = require('../utils/scraper');
const { detectPlatform } = require('../utils/helpers');

// GET /api/products?url=<product_url>
router.get('/', async (req, res) => {
  try {
    const { url } = req.query;

    if (!url) {
      return res.status(400).json({ 
        error: 'URL parameter is required',
        example: '/api/products?url=https://www.amazon.in/dp/B07ZPKN6YR'
      });
    }

    const platform = detectPlatform(url);

    if (!platform) {
      return res.status(400).json({ 
        error: 'Unsupported platform',
        supported: ['amazon', 'flipkart', 'myntra', 'ajio', 'meesho', 'snapdeal']
      });
    }

    let product;

    switch (platform) {
      case 'amazon':
        product = await scrapeAmazon(url);
        break;
      case 'flipkart':
        product = await scrapeFlipkart(url);
        break;
      default:
        return res.status(400).json({ 
          error: `Scraping for ${platform} is not yet implemented`
        });
    }

    res.json(product);
  } catch (error) {
    console.error('Product route error:', error.message);
    res.status(500).json({ 
      error: 'Failed to fetch product',
      message: error.message
    });
  }
});

// GET /api/products/:platform/:id
router.get('/:platform/:id', async (req, res) => {
  try {
    const { platform, id } = req.params;

    let url;
    let product;

    switch (platform) {
      case 'amazon':
        url = `https://www.amazon.in/dp/${id}`;
        product = await scrapeAmazon(url);
        break;
      case 'flipkart':
        url = `https://www.flipkart.com/product/p/${id}`;
        product = await scrapeFlipkart(url);
        break;
      default:
        return res.status(400).json({ 
          error: `Platform ${platform} is not supported`
        });
    }

    res.json(product);
  } catch (error) {
    console.error('Product by ID error:', error.message);
    res.status(500).json({ 
      error: 'Failed to fetch product',
      message: error.message
    });
  }
});

module.exports = router;