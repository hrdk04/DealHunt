// backend/src/routes/debug.js
const express = require('express');
const router = express.Router();
const axios = require('axios');
const cheerio = require('cheerio');
const { getRandomUserAgent } = require('../utils/helpers');

// Debug endpoint to analyze Flipkart structure
router.get('/flipkart', async (req, res) => {
  try {
    const query = req.query.q || 'smartphone';
    const searchUrl = `https://www.flipkart.com/search?q=${encodeURIComponent(query)}`;
    
    console.log('[Debug] Fetching Flipkart for analysis:', searchUrl);
    
    const response = await axios.get(searchUrl, {
      headers: {
        'User-Agent': getRandomUserAgent(),
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-IN,en;q=0.9',
      },
      timeout: 15000
    });

    const $ = cheerio.load(response.data);
    
    // Find all unique class names that might be product containers
    const analysis = {
      htmlLength: response.data.length,
      potentialContainers: {},
      links: [],
      images: [],
      prices: []
    };

    // Find all divs with class names
    $('div[class]').each((i, el) => {
      const className = $(el).attr('class');
      if (className && className.length < 50) {
        analysis.potentialContainers[className] = (analysis.potentialContainers[className] || 0) + 1;
      }
    });

    // Find product links
    $('a[href*="/p/"]').slice(0, 10).each((i, el) => {
      const $el = $(el);
      analysis.links.push({
        href: $el.attr('href')?.substring(0, 100),
        title: $el.attr('title')?.substring(0, 50),
        text: $el.text().trim().substring(0, 50),
        parentClass: $el.parent().attr('class')
      });
    });

    // Find images
    $('img[src*="rukminim"], img[src*="flixcart"]').slice(0, 5).each((i, el) => {
      analysis.images.push({
        src: $(el).attr('src')?.substring(0, 100),
        parentClass: $(el).parent().attr('class')
      });
    });

    // Find price-like elements (containing ₹)
    $('*:contains("₹")').slice(0, 20).each((i, el) => {
      const text = $(el).text().trim();
      if (text.match(/^₹[\d,]+$/) || text.match(/^₹\s*[\d,]+$/)) {
        analysis.prices.push({
          text: text.substring(0, 30),
          tag: el.tagName,
          class: $(el).attr('class')?.substring(0, 50)
        });
      }
    });

    // Filter containers that appear multiple times (likely product cards)
    const repeatingContainers = {};
    for (const [className, count] of Object.entries(analysis.potentialContainers)) {
      if (count >= 5 && count <= 50) {
        repeatingContainers[className] = count;
      }
    }
    analysis.repeatingContainers = repeatingContainers;

    // Sort by count
    const sorted = Object.entries(repeatingContainers)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20);
    analysis.topContainers = sorted;

    console.log('[Debug] Analysis complete');
    console.log('[Debug] Top containers:', sorted.slice(0, 5));
    
    res.json(analysis);

  } catch (error) {
    console.error('[Debug] Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;