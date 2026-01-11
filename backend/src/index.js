// backend/src/index.js
const express = require('express');
const cors = require('cors');
const productRoutes = require('./routes/products');
const trendingRoutes = require('./routes/trending');
const searchRoutes = require('./routes/search');
const debugRoutes = require('./routes/debug');
const app = express();
const PORT = process.env.PORT || 3001;

// CORS - Allow all origins in development
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept']
}));

app.use(express.json());

// Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.url} - ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// Routes
app.use('/api/products', productRoutes);
app.use('/api/trending', trendingRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/debug', debugRoutes);

// Health check
app.get('/', (req, res) => {
  const { getCacheStats } = require('./utils/scraper');
  res.json({ 
    status: 'running',
    message: 'DealHunt API is running',
    version: '2.0.0',
    cache: getCacheStats(),
    endpoints: {
      products: '/api/products?url=<product_url>',
      trending: '/api/trending',
      search: '/api/search?query=<search_term>',
      debug: '/api/debug/flipkart?q=<query>'
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Error handling
app.use((err, req, res, next) => {
  console.error('Server Error:', err.message);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

// Listen on all interfaces
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 DealHunt Backend running on http://localhost:${PORT}`);
  console.log(`📱 For mobile devices, use: http://<YOUR_IP>:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/`);
});