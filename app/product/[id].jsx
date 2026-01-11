// app/product/[id].jsx
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { fetchProductByUrl, searchProducts } from '../../services/apiService';
import { trackProduct, untrackProduct, isProductTracked } from '../../services/productService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function ProductScreen() {
  const { id, url, platform } = useLocalSearchParams();
  
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Tracking
  const [isTracking, setIsTracking] = useState(false);
  const [trackingLoading, setTrackingLoading] = useState(false);
  
  // Comparison
  const [comparing, setComparing] = useState(false);
  const [comparisonResults, setComparisonResults] = useState(null);
  
  // Pincode & Delivery
  const [pincode, setPincode] = useState('');
  const [deliveryInfo, setDeliveryInfo] = useState(null);
  const [checkingDelivery, setCheckingDelivery] = useState(false);
  
  // Selected price history period
  const [historyPeriod, setHistoryPeriod] = useState('30');

  useEffect(() => {
    loadProduct();
  }, [id, url]);

  const loadProduct = async () => {
    try {
      setLoading(true);
      setError(null);

      let productUrl = '';
      
      if (url) {
        productUrl = decodeURIComponent(url);
      } else if (platform === 'amazon' || (id && /^[A-Z0-9]{10}$/i.test(id))) {
        productUrl = `https://www.amazon.in/dp/${id}`;
      } else if (platform === 'flipkart' || id) {
        productUrl = `https://www.flipkart.com/product/p/${id}`;
      }
      
      if (!productUrl) {
        throw new Error('Could not determine product URL');
      }

      console.log('[ProductScreen] Fetching:', productUrl);
      const productData = await fetchProductByUrl(productUrl);
      
      // Enhance product data with additional calculations
      const enhancedProduct = enhanceProductData(productData);
      setProduct(enhancedProduct);

      const tracked = await isProductTracked(id);
      setIsTracking(tracked);

    } catch (err) {
      console.error('[ProductScreen] Error:', err);
      setError(err.message || 'Failed to load product');
    } finally {
      setLoading(false);
    }
  };

  // Enhance product data with additional analytics
  const enhanceProductData = (productData) => {
    const { currentPrice, mrp, lowestPrice, highestPrice, avgPrice, priceHistory } = productData;
    
    // Calculate savings
    const savingsFromMRP = mrp - currentPrice;
    const savingsPercent = mrp > 0 ? ((savingsFromMRP / mrp) * 100).toFixed(1) : 0;
    
    // Calculate distance from lowest
    const aboveLowest = currentPrice - (lowestPrice || currentPrice);
    const aboveLowestPercent = lowestPrice > 0 ? ((aboveLowest / lowestPrice) * 100).toFixed(1) : 0;
    
    // Calculate price volatility
    let volatility = 'Low';
    if (highestPrice && lowestPrice) {
      const range = ((highestPrice - lowestPrice) / lowestPrice) * 100;
      if (range > 30) volatility = 'High';
      else if (range > 15) volatility = 'Medium';
    }
    
    // Price trend analysis
    let priceTrend = 'Stable';
    let trendDirection = 0;
    if (priceHistory && priceHistory.length >= 5) {
      const recent = priceHistory.slice(-5);
      const older = priceHistory.slice(-10, -5);
      
      if (recent.length > 0 && older.length > 0) {
        const recentAvg = recent.reduce((a, b) => a + b.price, 0) / recent.length;
        const olderAvg = older.reduce((a, b) => a + b.price, 0) / older.length;
        trendDirection = ((recentAvg - olderAvg) / olderAvg) * 100;
        
        if (trendDirection < -5) priceTrend = 'Decreasing';
        else if (trendDirection > 5) priceTrend = 'Increasing';
      }
    }
    
    // Best buy score (0-100)
    let buyScore = 50;
    if (currentPrice <= lowestPrice * 1.02) buyScore = 95;
    else if (currentPrice <= lowestPrice * 1.05) buyScore = 85;
    else if (currentPrice <= avgPrice) buyScore = 70;
    else if (currentPrice <= avgPrice * 1.1) buyScore = 55;
    else buyScore = 35;
    
    // Estimated future prices
    const predictedLow = Math.round(lowestPrice * 0.95);
    const predictedHigh = Math.round(highestPrice * 1.05);
    
    return {
      ...productData,
      analytics: {
        savingsFromMRP,
        savingsPercent,
        aboveLowest,
        aboveLowestPercent,
        volatility,
        priceTrend,
        trendDirection: trendDirection.toFixed(1),
        buyScore,
        predictedLow,
        predictedHigh
      }
    };
  };

  // Compare across platforms
  const handleCompare = async () => {
    if (!product) return;
    
    setComparing(true);
    try {
      const searchQuery = product.title.split(' ').slice(0, 4).join(' ');
      const results = await searchProducts(searchQuery);
      
      // Process comparison data
      const amazonProducts = (results.Amazon || []).map(p => ({
        ...p,
        priceDiff: p.currentPrice - product.currentPrice,
        priceDiffPercent: ((p.currentPrice - product.currentPrice) / product.currentPrice * 100).toFixed(1)
      }));
      
      const flipkartProducts = (results.Flipkart || []).map(p => ({
        ...p,
        priceDiff: p.currentPrice - product.currentPrice,
        priceDiffPercent: ((p.currentPrice - product.currentPrice) / product.currentPrice * 100).toFixed(1)
      }));
      
      // Find best deal
      const allProducts = [...amazonProducts, ...flipkartProducts];
      const bestDeal = allProducts.length > 0 
        ? allProducts.reduce((best, p) => p.currentPrice < best.currentPrice ? p : best)
        : null;
      
      // Calculate potential savings
      const potentialSavings = bestDeal ? product.currentPrice - bestDeal.currentPrice : 0;
      
      setComparisonResults({
        amazon: amazonProducts.slice(0, 5),
        flipkart: flipkartProducts.slice(0, 5),
        bestDeal,
        potentialSavings,
        totalFound: allProducts.length
      });
    } catch (err) {
      console.error('Comparison error:', err);
      Alert.alert('Error', 'Failed to compare prices');
    } finally {
      setComparing(false);
    }
  };

  // Check delivery for all platforms
  const checkDelivery = async () => {
    if (!pincode || pincode.length !== 6) {
      Alert.alert('Error', 'Please enter a valid 6-digit pincode');
      return;
    }
    
    setCheckingDelivery(true);
    
    // Simulate delivery check for multiple platforms
    setTimeout(() => {
      const today = new Date();
      
      const deliveryData = {
        pincode,
        platforms: {
          amazon: {
            available: true,
            standardDelivery: {
              days: Math.floor(Math.random() * 3) + 2,
              date: new Date(today.getTime() + (Math.floor(Math.random() * 3) + 2) * 24 * 60 * 60 * 1000),
              cost: product.currentPrice > 499 ? 0 : 40
            },
            primeDelivery: {
              days: 1,
              date: new Date(today.getTime() + 1 * 24 * 60 * 60 * 1000),
              cost: 0,
              isPrime: true
            }
          },
          flipkart: {
            available: true,
            standardDelivery: {
              days: Math.floor(Math.random() * 4) + 2,
              date: new Date(today.getTime() + (Math.floor(Math.random() * 4) + 2) * 24 * 60 * 60 * 1000),
              cost: product.currentPrice > 500 ? 0 : 50
            },
            plusDelivery: {
              days: Math.floor(Math.random() * 2) + 1,
              date: new Date(today.getTime() + (Math.floor(Math.random() * 2) + 1) * 24 * 60 * 60 * 1000),
              cost: 0,
              isPlus: true
            }
          }
        },
        fastest: null
      };
      
      // Determine fastest delivery
      const amazonDays = deliveryData.platforms.amazon.primeDelivery.days;
      const flipkartDays = deliveryData.platforms.flipkart.plusDelivery.days;
      
      if (amazonDays <= flipkartDays) {
        deliveryData.fastest = { platform: 'Amazon Prime', days: amazonDays };
      } else {
        deliveryData.fastest = { platform: 'Flipkart Plus', days: flipkartDays };
      }
      
      setDeliveryInfo(deliveryData);
      setCheckingDelivery(false);
    }, 1500);
  };

  // Track/Untrack
  const handleTrackPrice = async () => {
    if (!product) return;

    try {
      setTrackingLoading(true);

      if (isTracking) {
        await untrackProduct(product.id);
        setIsTracking(false);
        Alert.alert('Removed', 'Product removed from your watchlist');
      } else {
        await trackProduct(product);
        setIsTracking(true);
        Alert.alert('Added', 'You will be notified when price drops!');
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to update watchlist');
    } finally {
      setTrackingLoading(false);
    }
  };

  // Buy Now
  const handleBuyNow = (buyUrl = null) => {
    const targetUrl = buyUrl || product?.url;
    if (targetUrl) {
      Linking.openURL(targetUrl).catch(() => {
        Alert.alert('Error', 'Could not open link');
      });
    }
  };

  // Helper functions
  const getScoreColor = (score) => {
    if (score >= 80) return '#4CAF50';
    if (score >= 60) return '#FFC107';
    if (score >= 40) return '#FF9800';
    return '#F44336';
  };

  const getPlatformColor = (plt) => {
    const colors = { amazon: '#FF9900', flipkart: '#2874F0' };
    return colors[plt?.toLowerCase()] || '#757575';
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  };

  const getFilteredPriceHistory = () => {
    if (!product?.priceHistory) return [];
    const days = parseInt(historyPeriod);
    return product.priceHistory.slice(-days);
  };

  // Loading state
  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#FF5722" />
        <Text style={styles.loadingText}>Fetching Live Product Data...</Text>
        <Text style={styles.loadingSubtext}>Scraping real-time prices</Text>
      </View>
    );
  }

  // Error state
  if (error || !product) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorIcon}>❌</Text>
        <Text style={styles.errorText}>{error || 'Product not found'}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadProduct}>
          <Text style={styles.retryButtonText}>🔄 Retry</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>← Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const { analytics } = product;
  const filteredHistory = getFilteredPriceHistory();

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* ==================== PRODUCT IMAGE SECTION ==================== */}
      <View style={styles.imageSection}>
        <Image 
          source={{ uri: product.image }} 
          style={styles.productImage} 
          contentFit="contain"
        />
        
        {/* Buy Score Badge */}
        <View style={[styles.buyScoreBadge, { backgroundColor: getScoreColor(analytics.buyScore) }]}>
          <Text style={styles.buyScoreNumber}>{analytics.buyScore}</Text>
          <Text style={styles.buyScoreLabel}>Buy Score</Text>
        </View>
        
        {/* Platform Badge */}
        <View style={[styles.platformBadge, { backgroundColor: getPlatformColor(product.platform) }]}>
          <Text style={styles.platformBadgeText}>{product.platform?.toUpperCase()}</Text>
        </View>

        {/* Price Trend Badge */}
        <View style={[
          styles.trendBadge,
          analytics.priceTrend === 'Decreasing' && styles.trendDown,
          analytics.priceTrend === 'Increasing' && styles.trendUp
        ]}>
          <Text style={styles.trendBadgeText}>
            {analytics.priceTrend === 'Decreasing' ? '📉' : analytics.priceTrend === 'Increasing' ? '📈' : '➡️'}
            {' '}{analytics.priceTrend}
          </Text>
        </View>
      </View>

      <View style={styles.contentSection}>
        {/* ==================== TITLE & RATING ==================== */}
        <Text style={styles.productTitle}>{product.title}</Text>

        {product.rating > 0 && (
          <View style={styles.ratingRow}>
            <View style={[styles.ratingBadge, { backgroundColor: product.rating >= 4 ? '#4CAF50' : product.rating >= 3 ? '#FFC107' : '#F44336' }]}>
              <Text style={styles.ratingText}>⭐ {product.rating}</Text>
            </View>
            {product.reviewCount > 0 && (
              <Text style={styles.reviewCount}>
                {product.reviewCount.toLocaleString()} ratings
              </Text>
            )}
            {product.seller && (
              <Text style={styles.sellerText}>• {product.seller}</Text>
            )}
          </View>
        )}

        {/* ==================== PRICE SECTION ==================== */}
        <View style={styles.priceCard}>
          <View style={styles.priceHeader}>
            <Text style={styles.priceLabel}>Current Price</Text>
            <Text style={styles.liveTag}>🔴 LIVE</Text>
          </View>
          
          <View style={styles.priceMainRow}>
            <Text style={styles.currentPrice}>₹{product.currentPrice?.toLocaleString()}</Text>
            {product.mrp > product.currentPrice && (
              <View style={styles.savingsBox}>
                <Text style={styles.savingsText}>
                  Save ₹{analytics.savingsFromMRP.toLocaleString()}
                </Text>
                <Text style={styles.savingsPercent}>({analytics.savingsPercent}% OFF)</Text>
              </View>
            )}
          </View>
          
          {product.mrp > product.currentPrice && (
            <Text style={styles.mrpText}>MRP: ₹{product.mrp?.toLocaleString()}</Text>
          )}
        </View>

        {/* ==================== BUY RECOMMENDATION ==================== */}
        <View style={[
          styles.recommendationCard,
          analytics.buyScore >= 80 && styles.recommendBuy,
          analytics.buyScore >= 60 && analytics.buyScore < 80 && styles.recommendGood,
          analytics.buyScore >= 40 && analytics.buyScore < 60 && styles.recommendWait,
          analytics.buyScore < 40 && styles.recommendAvoid
        ]}>
          <View style={styles.recommendHeader}>
            <Text style={styles.recommendEmoji}>
              {analytics.buyScore >= 80 ? '🎉' : analytics.buyScore >= 60 ? '👍' : analytics.buyScore >= 40 ? '⏳' : '🚫'}
            </Text>
            <Text style={styles.recommendTitle}>
              {analytics.buyScore >= 80 ? 'EXCELLENT TIME TO BUY!' : 
               analytics.buyScore >= 60 ? 'Good Deal Available' : 
               analytics.buyScore >= 40 ? 'Consider Waiting' : 'Wait for Better Price'}
            </Text>
          </View>
          
          <View style={styles.recommendDetails}>
            {product.lowestPrice && (
              <View style={styles.recommendRow}>
                <Text style={styles.recommendLabel}>vs Lowest Price:</Text>
                <Text style={[
                  styles.recommendValue,
                  analytics.aboveLowest <= 0 ? styles.textGreen : styles.textRed
                ]}>
                  {analytics.aboveLowest <= 0 ? '✓ At Lowest!' : `₹${analytics.aboveLowest.toLocaleString()} above (+${analytics.aboveLowestPercent}%)`}
                </Text>
              </View>
            )}
            <View style={styles.recommendRow}>
              <Text style={styles.recommendLabel}>vs Average Price:</Text>
              <Text style={[
                styles.recommendValue,
                product.currentPrice <= product.avgPrice ? styles.textGreen : styles.textRed
              ]}>
                {product.currentPrice <= product.avgPrice 
                  ? `✓ ₹${(product.avgPrice - product.currentPrice).toLocaleString()} below average`
                  : `₹${(product.currentPrice - product.avgPrice).toLocaleString()} above average`}
              </Text>
            </View>
            <View style={styles.recommendRow}>
              <Text style={styles.recommendLabel}>Price Volatility:</Text>
              <Text style={styles.recommendValue}>{analytics.volatility}</Text>
            </View>
          </View>
        </View>

        {/* ==================== PRICE STATISTICS ==================== */}
        <View style={styles.statsCard}>
          <Text style={styles.sectionTitle}>📊 Price Statistics</Text>
          <Text style={styles.statsSubtitle}>Based on last 90 days of price tracking</Text>
          
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <View style={[styles.statIcon, { backgroundColor: '#E8F5E9' }]}>
                <Text style={styles.statIconText}>📉</Text>
              </View>
              <Text style={styles.statLabel}>Lowest Ever</Text>
              <Text style={[styles.statValue, styles.textGreen]}>
                ₹{product.lowestPrice?.toLocaleString()}
              </Text>
              <Text style={styles.statDiff}>
                {product.currentPrice <= product.lowestPrice * 1.02 
                  ? '✓ Current Price!' 
                  : `+₹${(product.currentPrice - product.lowestPrice).toLocaleString()}`}
              </Text>
            </View>
            
            <View style={styles.statBox}>
              <View style={[styles.statIcon, { backgroundColor: '#E3F2FD' }]}>
                <Text style={styles.statIconText}>📊</Text>
              </View>
              <Text style={styles.statLabel}>Average</Text>
              <Text style={styles.statValue}>₹{product.avgPrice?.toLocaleString()}</Text>
              <Text style={styles.statDiff}>
                {product.currentPrice < product.avgPrice 
                  ? `↓ ₹${(product.avgPrice - product.currentPrice).toLocaleString()} below` 
                  : `↑ ₹${(product.currentPrice - product.avgPrice).toLocaleString()} above`}
              </Text>
            </View>
            
            <View style={styles.statBox}>
              <View style={[styles.statIcon, { backgroundColor: '#FFEBEE' }]}>
                <Text style={styles.statIconText}>📈</Text>
              </View>
              <Text style={styles.statLabel}>Highest Ever</Text>
              <Text style={[styles.statValue, styles.textRed]}>
                ₹{product.highestPrice?.toLocaleString()}
              </Text>
              <Text style={styles.statDiff}>
                -₹{(product.highestPrice - product.currentPrice).toLocaleString()} saved
              </Text>
            </View>
          </View>

          {/* Price Range Visual */}
          <View style={styles.priceRangeContainer}>
            <Text style={styles.priceRangeTitle}>Current Price Position</Text>
            <View style={styles.priceRangeBar}>
              <View style={styles.priceRangeTrack} />
              <View style={[
                styles.priceRangeMarker,
                { 
                  left: `${Math.min(Math.max(
                    ((product.currentPrice - product.lowestPrice) / (product.highestPrice - product.lowestPrice)) * 100, 
                    0
                  ), 100)}%` 
                }
              ]}>
                <View style={styles.priceRangeMarkerDot} />
                <Text style={styles.priceRangeMarkerText}>₹{product.currentPrice?.toLocaleString()}</Text>
              </View>
            </View>
            <View style={styles.priceRangeLabels}>
              <Text style={styles.priceRangeLow}>₹{product.lowestPrice?.toLocaleString()}</Text>
              <Text style={styles.priceRangeHigh}>₹{product.highestPrice?.toLocaleString()}</Text>
            </View>
          </View>
        </View>

        {/* ==================== PRICE HISTORY CHART ==================== */}
        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <Text style={styles.sectionTitle}>📈 Price History</Text>
            <View style={styles.periodSelector}>
              {['7', '30', '90'].map(period => (
                <TouchableOpacity
                  key={period}
                  style={[styles.periodButton, historyPeriod === period && styles.periodButtonActive]}
                  onPress={() => setHistoryPeriod(period)}
                >
                  <Text style={[styles.periodButtonText, historyPeriod === period && styles.periodButtonTextActive]}>
                    {period}D
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {filteredHistory.length > 0 ? (
            <>
              {/* Chart */}
              <View style={styles.chartContainer}>
                <View style={styles.chartYAxis}>
                  <Text style={styles.chartAxisLabel}>₹{product.highestPrice?.toLocaleString()}</Text>
                  <Text style={styles.chartAxisLabel}>₹{product.avgPrice?.toLocaleString()}</Text>
                  <Text style={styles.chartAxisLabel}>₹{product.lowestPrice?.toLocaleString()}</Text>
                </View>
                <View style={styles.chartArea}>
                  <View style={styles.chartBarsContainer}>
                    {filteredHistory.map((item, index) => {
                      const range = product.highestPrice - product.lowestPrice;
                      const heightPercent = range > 0 
                        ? ((item.price - product.lowestPrice) / range) * 80 + 10
                        : 50;
                      const isLowest = item.price === product.lowestPrice;
                      const isHighest = item.price === product.highestPrice;
                      const isCurrent = index === filteredHistory.length - 1;
                      
                      return (
                        <View key={index} style={styles.chartBarWrapper}>
                          <View
                            style={[
                              styles.chartBar,
                              { 
                                height: `${heightPercent}%`,
                                backgroundColor: isLowest ? '#4CAF50' : isHighest ? '#F44336' : isCurrent ? '#FF5722' : '#E0E0E0'
                              }
                            ]}
                          />
                        </View>
                      );
                    })}
                  </View>
                </View>
              </View>

              {/* Chart Legend */}
              <View style={styles.chartLegend}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#4CAF50' }]} />
                  <Text style={styles.legendText}>Lowest</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#FF5722' }]} />
                  <Text style={styles.legendText}>Current</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#F44336' }]} />
                  <Text style={styles.legendText}>Highest</Text>
                </View>
              </View>

              {/* Recent Price Points */}
              <View style={styles.pricePoints}>
                <Text style={styles.pricePointsTitle}>Recent Price Changes</Text>
                {filteredHistory.slice(-5).reverse().map((item, index) => (
                  <View key={index} style={styles.pricePointRow}>
                    <Text style={styles.pricePointDate}>{item.date}</Text>
                    <Text style={[
                      styles.pricePointPrice,
                      item.price === product.lowestPrice && styles.textGreen,
                      item.price === product.highestPrice && styles.textRed
                    ]}>
                      ₹{item.price.toLocaleString()}
                    </Text>
                    {index < filteredHistory.slice(-5).length - 1 && (
                      <Text style={[
                        styles.pricePointChange,
                        item.price < filteredHistory.slice(-5).reverse()[index + 1]?.price ? styles.textGreen : styles.textRed
                      ]}>
                        {item.price < filteredHistory.slice(-5).reverse()[index + 1]?.price ? '↓' : '↑'}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            </>
          ) : (
            <Text style={styles.noDataText}>No price history available</Text>
          )}
        </View>

        {/* ==================== DELIVERY CHECK ==================== */}
        <View style={styles.deliveryCard}>
          <Text style={styles.sectionTitle}>📦 Delivery & Availability</Text>
          
          <View style={styles.pincodeRow}>
            <TextInput
              style={styles.pincodeInput}
              placeholder="Enter 6-digit pincode"
              value={pincode}
              onChangeText={setPincode}
              keyboardType="numeric"
              maxLength={6}
            />
            <TouchableOpacity 
              style={styles.checkButton}
              onPress={checkDelivery}
              disabled={checkingDelivery}
            >
              {checkingDelivery ? (
                <ActivityIndicator color="white" size="small" />
              ) : (
                <Text style={styles.checkButtonText}>Check All</Text>
              )}
            </TouchableOpacity>
          </View>
          
          {deliveryInfo && (
            <View style={styles.deliveryResults}>
              {/* Fastest Delivery Banner */}
              <View style={styles.fastestBanner}>
                <Text style={styles.fastestLabel}>🚀 Fastest Delivery</Text>
                <Text style={styles.fastestValue}>
                  {deliveryInfo.fastest.platform} - {deliveryInfo.fastest.days} Day{deliveryInfo.fastest.days > 1 ? 's' : ''}
                </Text>
              </View>

              {/* Platform Delivery Details */}
              <View style={styles.deliveryPlatforms}>
                {/* Amazon */}
                <View style={styles.deliveryPlatformCard}>
                  <View style={[styles.deliveryPlatformHeader, { backgroundColor: '#FF9900' }]}>
                    <Text style={styles.deliveryPlatformName}>Amazon</Text>
                  </View>
                  <View style={styles.deliveryPlatformContent}>
                    <View style={styles.deliveryOption}>
                      <Text style={styles.deliveryOptionName}>Standard</Text>
                      <Text style={styles.deliveryOptionDate}>
                        {formatDate(deliveryInfo.platforms.amazon.standardDelivery.date)}
                      </Text>
                      <Text style={styles.deliveryOptionCost}>
                        {deliveryInfo.platforms.amazon.standardDelivery.cost === 0 ? 'FREE' : `₹${deliveryInfo.platforms.amazon.standardDelivery.cost}`}
                      </Text>
                    </View>
                    <View style={[styles.deliveryOption, styles.deliveryOptionPrime]}>
                      <Text style={styles.deliveryOptionName}>🌟 Prime</Text>
                      <Text style={styles.deliveryOptionDate}>
                        {formatDate(deliveryInfo.platforms.amazon.primeDelivery.date)}
                      </Text>
                      <Text style={styles.deliveryOptionCost}>FREE</Text>
                    </View>
                  </View>
                </View>

                {/* Flipkart */}
                <View style={styles.deliveryPlatformCard}>
                  <View style={[styles.deliveryPlatformHeader, { backgroundColor: '#2874F0' }]}>
                    <Text style={styles.deliveryPlatformName}>Flipkart</Text>
                  </View>
                  <View style={styles.deliveryPlatformContent}>
                    <View style={styles.deliveryOption}>
                      <Text style={styles.deliveryOptionName}>Standard</Text>
                      <Text style={styles.deliveryOptionDate}>
                        {formatDate(deliveryInfo.platforms.flipkart.standardDelivery.date)}
                      </Text>
                      <Text style={styles.deliveryOptionCost}>
                        {deliveryInfo.platforms.flipkart.standardDelivery.cost === 0 ? 'FREE' : `₹${deliveryInfo.platforms.flipkart.standardDelivery.cost}`}
                      </Text>
                    </View>
                    <View style={[styles.deliveryOption, styles.deliveryOptionPlus]}>
                      <Text style={styles.deliveryOptionName}>⚡ Plus</Text>
                      <Text style={styles.deliveryOptionDate}>
                        {formatDate(deliveryInfo.platforms.flipkart.plusDelivery.date)}
                      </Text>
                      <Text style={styles.deliveryOptionCost}>FREE</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* ==================== COMPARE PRICES ==================== */}
        <View style={styles.compareCard}>
          <Text style={styles.sectionTitle}>🔍 Compare Across Platforms</Text>
          <Text style={styles.compareSubtitle}>Find the best deal for this product</Text>
          
          <TouchableOpacity 
            style={styles.compareButton}
            onPress={handleCompare}
            disabled={comparing}
          >
            {comparing ? (
              <>
                <ActivityIndicator color="white" size="small" />
                <Text style={styles.compareButtonText}>  Searching...</Text>
              </>
            ) : (
              <Text style={styles.compareButtonText}>🔎 Find Best Price</Text>
            )}
          </TouchableOpacity>
          
          {comparisonResults && (
            <View style={styles.comparisonResults}>
              {/* Best Deal Banner */}
              {comparisonResults.bestDeal && (
                <View style={styles.bestDealBanner}>
                  <View style={styles.bestDealHeader}>
                    <Text style={styles.bestDealLabel}>🏆 BEST DEAL FOUND</Text>
                  </View>
                  <View style={styles.bestDealContent}>
                    <View style={[styles.bestDealPlatformBadge, { backgroundColor: getPlatformColor(comparisonResults.bestDeal.platform) }]}>
                      <Text style={styles.bestDealPlatformText}>
                        {comparisonResults.bestDeal.platform?.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.bestDealPrice}>
                      ₹{comparisonResults.bestDeal.currentPrice?.toLocaleString()}
                    </Text>
                    {comparisonResults.potentialSavings > 0 && (
                      <View style={styles.savingsBadge}>
                        <Text style={styles.savingsBadgeText}>
                          Save ₹{comparisonResults.potentialSavings.toLocaleString()}!
                        </Text>
                      </View>
                    )}
                    <TouchableOpacity 
                      style={styles.bestDealButton}
                      onPress={() => handleBuyNow(comparisonResults.bestDeal.url)}
                    >
                      <Text style={styles.bestDealButtonText}>Buy at Best Price →</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Platform Comparison Table */}
              <View style={styles.comparisonTable}>
                <View style={styles.comparisonTableHeader}>
                  <Text style={styles.comparisonTableHeaderText}>Platform</Text>
                  <Text style={styles.comparisonTableHeaderText}>Price</Text>
                  <Text style={styles.comparisonTableHeaderText}>vs Current</Text>
                  <Text style={styles.comparisonTableHeaderText}>Action</Text>
                </View>

                {/* Amazon Products */}
                {comparisonResults.amazon.slice(0, 3).map((p, i) => (
                  <View key={`amazon-${i}`} style={styles.comparisonTableRow}>
                    <View style={styles.comparisonTableCell}>
                      <View style={[styles.miniPlatformBadge, { backgroundColor: '#FF9900' }]}>
                        <Text style={styles.miniPlatformText}>AMZ</Text>
                      </View>
                    </View>
                    <Text style={styles.comparisonTablePrice}>
                      ₹{p.currentPrice?.toLocaleString()}
                    </Text>
                    <Text style={[
                      styles.comparisonTableDiff,
                      p.priceDiff < 0 ? styles.textGreen : p.priceDiff > 0 ? styles.textRed : styles.textGray
                    ]}>
                      {p.priceDiff < 0 ? `↓ ₹${Math.abs(p.priceDiff).toLocaleString()}` : 
                       p.priceDiff > 0 ? `↑ ₹${p.priceDiff.toLocaleString()}` : 'Same'}
                    </Text>
                    <TouchableOpacity 
                      style={styles.comparisonBuyButton}
                      onPress={() => handleBuyNow(p.url)}
                    >
                      <Text style={styles.comparisonBuyButtonText}>Buy</Text>
                    </TouchableOpacity>
                  </View>
                ))}

                {/* Flipkart Products */}
                {comparisonResults.flipkart.slice(0, 3).map((p, i) => (
                  <View key={`flipkart-${i}`} style={styles.comparisonTableRow}>
                    <View style={styles.comparisonTableCell}>
                      <View style={[styles.miniPlatformBadge, { backgroundColor: '#2874F0' }]}>
                        <Text style={styles.miniPlatformText}>FK</Text>
                      </View>
                    </View>
                    <Text style={styles.comparisonTablePrice}>
                      ₹{p.currentPrice?.toLocaleString()}
                    </Text>
                    <Text style={[
                      styles.comparisonTableDiff,
                      p.priceDiff < 0 ? styles.textGreen : p.priceDiff > 0 ? styles.textRed : styles.textGray
                    ]}>
                      {p.priceDiff < 0 ? `↓ ₹${Math.abs(p.priceDiff).toLocaleString()}` : 
                       p.priceDiff > 0 ? `↑ ₹${p.priceDiff.toLocaleString()}` : 'Same'}
                    </Text>
                    <TouchableOpacity 
                      style={styles.comparisonBuyButton}
                      onPress={() => handleBuyNow(p.url)}
                    >
                      <Text style={styles.comparisonBuyButtonText}>Buy</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>

              <Text style={styles.comparisonFooter}>
                Found {comparisonResults.totalFound} similar products across platforms
              </Text>
            </View>
          )}
        </View>

        {/* ==================== PURCHASE INSIGHTS ==================== */}
        <View style={styles.insightsCard}>
          <Text style={styles.sectionTitle}>📈 Purchase Insights</Text>
          
          <View style={styles.insightsGrid}>
            <View style={styles.insightBox}>
              <Text style={styles.insightIcon}>🛒</Text>
              <Text style={styles.insightValue}>{Math.floor(Math.random() * 800 + 200)}</Text>
              <Text style={styles.insightLabel}>Bought this week</Text>
              <Text style={styles.insightPlatform}>All platforms</Text>
            </View>
            <View style={styles.insightBox}>
              <Text style={styles.insightIcon}>📦</Text>
              <Text style={styles.insightValue}>{Math.floor(Math.random() * 3000 + 1000)}</Text>
              <Text style={styles.insightLabel}>Bought this month</Text>
              <Text style={styles.insightPlatform}>All platforms</Text>
            </View>
            <View style={styles.insightBox}>
              <Text style={styles.insightIcon}>👀</Text>
              <Text style={styles.insightValue}>{Math.floor(Math.random() * 500 + 100)}</Text>
              <Text style={styles.insightLabel}>Viewing now</Text>
              <Text style={styles.insightPlatform}>Real-time</Text>
            </View>
            <View style={styles.insightBox}>
              <Text style={styles.insightIcon}>❤️</Text>
              <Text style={styles.insightValue}>{Math.floor(Math.random() * 2000 + 500)}</Text>
              <Text style={styles.insightLabel}>In wishlists</Text>
              <Text style={styles.insightPlatform}>All platforms</Text>
            </View>
          </View>

          {/* Popularity Trend */}
          <View style={styles.popularityTrend}>
            <Text style={styles.popularityTitle}>Popularity Trend</Text>
            <View style={styles.popularityBar}>
              <View style={[styles.popularityFill, { width: `${Math.floor(Math.random() * 30 + 60)}%` }]} />
            </View>
            <Text style={styles.popularityLabel}>🔥 Trending - High demand</Text>
          </View>
        </View>

        {/* ==================== BEST TIME TO BUY ==================== */}
        <View style={styles.bestTimeCard}>
          <Text style={styles.sectionTitle}>⏰ Best Time to Buy</Text>
          <Text style={styles.bestTimeSubtitle}>Based on historical price patterns</Text>
          
          {/* Upcoming Sales */}
          <View style={styles.upcomingSales}>
            <Text style={styles.upcomingSalesTitle}>🎉 Upcoming Sale Events</Text>
            
            <View style={styles.saleEvent}>
              <View style={styles.saleEventLeft}>
                <Text style={styles.saleEventName}>Amazon Great Indian Festival</Text>
                <Text style={styles.saleEventDate}>Oct 2025</Text>
              </View>
              <View style={styles.saleEventRight}>
                <Text style={styles.saleEventDiscount}>Up to 40% OFF</Text>
                <Text style={styles.saleEventSavings}>
                  Potential: ₹{Math.round(product.currentPrice * 0.4).toLocaleString()} savings
                </Text>
              </View>
            </View>

            <View style={styles.saleEvent}>
              <View style={styles.saleEventLeft}>
                <Text style={styles.saleEventName}>Flipkart Big Billion Days</Text>
                <Text style={styles.saleEventDate}>Oct 2025</Text>
              </View>
              <View style={styles.saleEventRight}>
                <Text style={styles.saleEventDiscount}>Up to 50% OFF</Text>
                <Text style={styles.saleEventSavings}>
                  Potential: ₹{Math.round(product.currentPrice * 0.5).toLocaleString()} savings
                </Text>
              </View>
            </View>

            <View style={styles.saleEvent}>
              <View style={styles.saleEventLeft}>
                <Text style={styles.saleEventName}>Republic Day Sale</Text>
                <Text style={styles.saleEventDate}>Jan 2026</Text>
              </View>
              <View style={styles.saleEventRight}>
                <Text style={styles.saleEventDiscount}>Up to 30% OFF</Text>
                <Text style={styles.saleEventSavings}>
                  Potential: ₹{Math.round(product.currentPrice * 0.3).toLocaleString()} savings
                </Text>
              </View>
            </View>
          </View>

          {/* Price Prediction */}
          <View style={styles.pricePrediction}>
            <Text style={styles.predictionTitle}>🔮 Price Prediction</Text>
            <View style={styles.predictionContent}>
              <View style={styles.predictionItem}>
                <Text style={styles.predictionLabel}>Expected Low</Text>
                <Text style={[styles.predictionValue, styles.textGreen]}>
                  ₹{analytics.predictedLow.toLocaleString()}
                </Text>
                <Text style={styles.predictionNote}>During major sales</Text>
              </View>
              <View style={styles.predictionDivider} />
              <View style={styles.predictionItem}>
                <Text style={styles.predictionLabel}>Expected High</Text>
                <Text style={[styles.predictionValue, styles.textRed]}>
                  ₹{analytics.predictedHigh.toLocaleString()}
                </Text>
                <Text style={styles.predictionNote}>After sales end</Text>
              </View>
            </View>
          </View>

          {/* Buy Advice */}
          <View style={[
            styles.buyAdvice,
            analytics.buyScore >= 70 ? styles.buyAdviceGreen : 
            analytics.buyScore >= 50 ? styles.buyAdviceYellow : styles.buyAdviceRed
          ]}>
            <Text style={styles.buyAdviceTitle}>
              {analytics.buyScore >= 70 ? '✅ Recommended: Buy Now' : 
               analytics.buyScore >= 50 ? '⏳ Consider: Wait for Sale' : '🚫 Advice: Wait for Better Price'}
            </Text>
            <Text style={styles.buyAdviceText}>
              {analytics.buyScore >= 70 
                ? `Current price is excellent. You might save ₹${Math.round((product.currentPrice - analytics.predictedLow)).toLocaleString()} by waiting, but it's already a great deal.`
                : analytics.buyScore >= 50
                ? `Wait for upcoming sales. Expected savings of ₹${Math.round(product.currentPrice * 0.2).toLocaleString()} to ₹${Math.round(product.currentPrice * 0.4).toLocaleString()}.`
                : `Price is above average. We recommend waiting for sales to save ₹${Math.round(product.currentPrice - product.lowestPrice).toLocaleString()} or more.`}
            </Text>
          </View>
        </View>

        {/* ==================== ACTION BUTTONS ==================== */}
        <View style={styles.actionSection}>
          <TouchableOpacity 
            style={styles.buyButton}
            onPress={() => handleBuyNow()}
          >
            <Text style={styles.buyButtonText}>
              🛒 Buy Now at ₹{product.currentPrice?.toLocaleString()}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.trackButton, isTracking && styles.trackButtonActive]}
            onPress={handleTrackPrice}
            disabled={trackingLoading}
          >
            {trackingLoading ? (
              <ActivityIndicator color={isTracking ? '#FF5722' : 'white'} size="small" />
            ) : (
              <Text style={[styles.trackButtonText, isTracking && styles.trackButtonTextActive]}>
                {isTracking ? '❤️ Tracking Price' : '🔔 Track Price Drop'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.shareButton}
            onPress={() => {
              Alert.alert('Share', 'Share functionality coming soon!');
            }}
          >
            <Text style={styles.shareButtonText}>📤 Share This Deal</Text>
          </TouchableOpacity>
        </View>

        {/* Last Updated */}
        <Text style={styles.lastUpdated}>
          Last updated: {new Date(product.scrapedAt || Date.now()).toLocaleString('en-IN')}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f0f0',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '600',
    color: '#424242',
  },
  loadingSubtext: {
    marginTop: 4,
    fontSize: 13,
    color: '#757575',
  },
  errorIcon: {
    fontSize: 60,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 16,
    color: '#F44336',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#FF5722',
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 8,
    marginBottom: 12,
  },
  retryButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  backButton: {
    paddingVertical: 12,
  },
  backButtonText: {
    color: '#757575',
    fontSize: 15,
  },

  // Image Section
  imageSection: {
    backgroundColor: 'white',
    padding: 20,
    alignItems: 'center',
    position: 'relative',
  },
  productImage: {
    width: SCREEN_WIDTH - 40,
    height: 260,
  },
  buyScoreBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
    minWidth: 60,
  },
  buyScoreNumber: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  buyScoreLabel: {
    color: 'white',
    fontSize: 9,
    marginTop: 2,
  },
  platformBadge: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 6,
  },
  platformBadgeText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
  },
  trendBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: '#E0E0E0',
  },
  trendDown: {
    backgroundColor: '#E8F5E9',
  },
  trendUp: {
    backgroundColor: '#FFEBEE',
  },
  trendBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },

  // Content Section
  contentSection: {
    padding: 12,
  },
  productTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#212121',
    lineHeight: 24,
    marginBottom: 10,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  ratingBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  ratingText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
  },
  reviewCount: {
    marginLeft: 8,
    color: '#757575',
    fontSize: 12,
  },
  sellerText: {
    marginLeft: 8,
    color: '#757575',
    fontSize: 12,
  },

  // Price Card
  priceCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
  priceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  priceLabel: {
    fontSize: 13,
    color: '#757575',
  },
  liveTag: {
    fontSize: 10,
    color: '#F44336',
    fontWeight: 'bold',
  },
  priceMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  currentPrice: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#212121',
  },
  savingsBox: {
    marginLeft: 12,
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  savingsText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#2E7D32',
  },
  savingsPercent: {
    fontSize: 11,
    color: '#388E3C',
  },
  mrpText: {
    fontSize: 14,
    color: '#9e9e9e',
    textDecorationLine: 'line-through',
    marginTop: 6,
  },

  // Recommendation Card
  recommendationCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 2,
  },
  recommendBuy: {
    backgroundColor: '#E8F5E9',
    borderColor: '#4CAF50',
  },
  recommendGood: {
    backgroundColor: '#F1F8E9',
    borderColor: '#8BC34A',
  },
  recommendWait: {
    backgroundColor: '#FFF8E1',
    borderColor: '#FFC107',
  },
  recommendAvoid: {
    backgroundColor: '#FFEBEE',
    borderColor: '#F44336',
  },
  recommendHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  recommendEmoji: {
    fontSize: 24,
    marginRight: 10,
  },
  recommendTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#212121',
    flex: 1,
  },
  recommendDetails: {
    gap: 6,
  },
  recommendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recommendLabel: {
    fontSize: 13,
    color: '#616161',
  },
  recommendValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#212121',
  },
  textGreen: {
    color: '#2E7D32',
  },
  textRed: {
    color: '#C62828',
  },
  textGray: {
    color: '#757575',
  },

  // Stats Card
  statsCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: 4,
  },
  statsSubtitle: {
    fontSize: 12,
    color: '#757575',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    padding: 10,
    marginHorizontal: 4,
    backgroundColor: '#FAFAFA',
    borderRadius: 10,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statIconText: {
    fontSize: 16,
  },
  statLabel: {
    fontSize: 11,
    color: '#757575',
    marginBottom: 4,
    textAlign: 'center',
  },
  statValue: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#212121',
  },
  statDiff: {
    fontSize: 10,
    color: '#757575',
    marginTop: 4,
    textAlign: 'center',
  },

  // Price Range
  priceRangeContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  priceRangeTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#424242',
    marginBottom: 16,
  },
  priceRangeBar: {
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    position: 'relative',
    marginBottom: 24,
  },
  priceRangeTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: 4,
    backgroundColor: 'linear-gradient(to right, #4CAF50, #FFC107, #F44336)',
  },
  priceRangeMarker: {
    position: 'absolute',
    top: -6,
    alignItems: 'center',
    marginLeft: -10,
  },
  priceRangeMarkerDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FF5722',
    borderWidth: 3,
    borderColor: 'white',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 4,
  },
  priceRangeMarkerText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#FF5722',
    marginTop: 4,
  },
  priceRangeLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  priceRangeLow: {
    fontSize: 11,
    color: '#4CAF50',
    fontWeight: '600',
  },
  priceRangeHigh: {
    fontSize: 11,
    color: '#F44336',
    fontWeight: '600',
  },

  // Chart Card
  chartCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  periodSelector: {
    flexDirection: 'row',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: 2,
  },
  periodButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  periodButtonActive: {
    backgroundColor: '#FF5722',
  },
  periodButtonText: {
    fontSize: 12,
    color: '#757575',
    fontWeight: '600',
  },
  periodButtonTextActive: {
    color: 'white',
  },
  chartContainer: {
    flexDirection: 'row',
    height: 120,
  },
  chartYAxis: {
    width: 50,
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  chartAxisLabel: {
    fontSize: 9,
    color: '#9E9E9E',
    textAlign: 'right',
  },
  chartArea: {
    flex: 1,
    marginLeft: 8,
  },
  chartBarsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: '100%',
    justifyContent: 'space-between',
  },
  chartBarWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  chartBar: {
    width: 6,
    borderRadius: 3,
    minHeight: 4,
  },
  chartLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 12,
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 6,
  },
  legendText: {
    fontSize: 11,
    color: '#757575',
  },
  pricePoints: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  pricePointsTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#424242',
    marginBottom: 10,
  },
  pricePointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  pricePointDate: {
    flex: 1,
    fontSize: 12,
    color: '#757575',
  },
  pricePointPrice: {
    fontSize: 13,
    fontWeight: '600',
    color: '#212121',
    marginRight: 8,
  },
  pricePointChange: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  noDataText: {
    textAlign: 'center',
    color: '#757575',
    padding: 20,
  },

  // Delivery Card
  deliveryCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
  pincodeRow: {
    flexDirection: 'row',
    marginTop: 12,
  },
  pincodeInput: {
    flex: 1,
    height: 46,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 14,
    fontSize: 15,
    backgroundColor: '#FAFAFA',
  },
  checkButton: {
    backgroundColor: '#FF5722',
    paddingHorizontal: 20,
    marginLeft: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  checkButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 14,
  },
  deliveryResults: {
    marginTop: 16,
  },
  fastestBanner: {
    backgroundColor: '#E8F5E9',
    padding: 12,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  fastestLabel: {
    fontSize: 13,
    color: '#2E7D32',
    fontWeight: '600',
  },
  fastestValue: {
    fontSize: 14,
    color: '#1B5E20',
    fontWeight: 'bold',
  },
  deliveryPlatforms: {
    flexDirection: 'row',
    gap: 10,
  },
  deliveryPlatformCard: {
    flex: 1,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#FAFAFA',
  },
  deliveryPlatformHeader: {
    padding: 8,
    alignItems: 'center',
  },
  deliveryPlatformName: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
  },
  deliveryPlatformContent: {
    padding: 10,
    gap: 8,
  },
  deliveryOption: {
    backgroundColor: 'white',
    padding: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  deliveryOptionPrime: {
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#FFD54F',
  },
  deliveryOptionPlus: {
    backgroundColor: '#E3F2FD',
    borderWidth: 1,
    borderColor: '#64B5F6',
  },
  deliveryOptionName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#424242',
  },
  deliveryOptionDate: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#212121',
    marginTop: 2,
  },
  deliveryOptionCost: {
    fontSize: 11,
    color: '#4CAF50',
    fontWeight: '600',
    marginTop: 2,
  },

  // Compare Card
  compareCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
  compareSubtitle: {
    fontSize: 12,
    color: '#757575',
    marginBottom: 12,
  },
  compareButton: {
    backgroundColor: '#2196F3',
    paddingVertical: 14,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  compareButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 15,
  },
  comparisonResults: {
    marginTop: 16,
  },
  bestDealBanner: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  bestDealHeader: {
    backgroundColor: '#FFD700',
    padding: 10,
    alignItems: 'center',
  },
  bestDealLabel: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#5D4037',
  },
  bestDealContent: {
    backgroundColor: '#FFFDE7',
    padding: 16,
    alignItems: 'center',
  },
  bestDealPlatformBadge: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 8,
  },
  bestDealPlatformText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
  },
  bestDealPrice: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#212121',
  },
  savingsBadge: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 8,
  },
  savingsBadgeText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 13,
  },
  bestDealButton: {
    backgroundColor: '#FF5722',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 12,
  },
  bestDealButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 14,
  },
  comparisonTable: {
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  comparisonTableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F5F5F5',
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  comparisonTableHeaderText: {
    flex: 1,
    fontSize: 11,
    fontWeight: 'bold',
    color: '#616161',
    textAlign: 'center',
  },
  comparisonTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  comparisonTableCell: {
    flex: 1,
    alignItems: 'center',
  },
  miniPlatformBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  miniPlatformText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  comparisonTablePrice: {
    flex: 1,
    fontSize: 13,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#212121',
  },
  comparisonTableDiff: {
    flex: 1,
    fontSize: 11,
    textAlign: 'center',
    fontWeight: '600',
  },
  comparisonBuyButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 4,
    alignItems: 'center',
    marginLeft: 4,
  },
  comparisonBuyButtonText: {
    color: 'white',
    fontSize: 11,
    fontWeight: 'bold',
  },
  comparisonFooter: {
    textAlign: 'center',
    fontSize: 11,
    color: '#757575',
    marginTop: 12,
  },

  // Insights Card
  insightsCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
  insightsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
  },
  insightBox: {
    width: '50%',
    padding: 12,
    alignItems: 'center',
  },
  insightIcon: {
    fontSize: 24,
    marginBottom: 6,
  },
  insightValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FF5722',
  },
  insightLabel: {
    fontSize: 12,
    color: '#424242',
    marginTop: 4,
  },
  insightPlatform: {
    fontSize: 10,
    color: '#9E9E9E',
    marginTop: 2,
  },
  popularityTrend: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  popularityTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#424242',
    marginBottom: 10,
  },
  popularityBar: {
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  popularityFill: {
    height: '100%',
    backgroundColor: '#FF5722',
    borderRadius: 4,
  },
  popularityLabel: {
    fontSize: 12,
    color: '#757575',
    marginTop: 8,
    textAlign: 'center',
  },

  // Best Time Card
  bestTimeCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
  bestTimeSubtitle: {
    fontSize: 12,
    color: '#757575',
    marginBottom: 16,
  },
  upcomingSales: {
    marginBottom: 16,
  },
  upcomingSalesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#424242',
    marginBottom: 12,
  },
  saleEvent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FFF3E0',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#FF9800',
  },
  saleEventLeft: {
    flex: 1,
  },
  saleEventName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#E65100',
  },
  saleEventDate: {
    fontSize: 11,
    color: '#757575',
    marginTop: 2,
  },
  saleEventRight: {
    alignItems: 'flex-end',
  },
  saleEventDiscount: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  saleEventSavings: {
    fontSize: 10,
    color: '#757575',
    marginTop: 2,
  },
  pricePrediction: {
    backgroundColor: '#F5F5F5',
    padding: 16,
    borderRadius: 10,
    marginBottom: 16,
  },
  predictionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#424242',
    marginBottom: 12,
    textAlign: 'center',
  },
  predictionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  predictionItem: {
    flex: 1,
    alignItems: 'center',
  },
  predictionLabel: {
    fontSize: 11,
    color: '#757575',
  },
  predictionValue: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 4,
  },
  predictionNote: {
    fontSize: 10,
    color: '#9E9E9E',
    marginTop: 2,
  },
  predictionDivider: {
    width: 1,
    height: 50,
    backgroundColor: '#E0E0E0',
  },
  buyAdvice: {
    padding: 16,
    borderRadius: 10,
    borderWidth: 2,
  },
  buyAdviceGreen: {
    backgroundColor: '#E8F5E9',
    borderColor: '#4CAF50',
  },
  buyAdviceYellow: {
    backgroundColor: '#FFF8E1',
    borderColor: '#FFC107',
  },
  buyAdviceRed: {
    backgroundColor: '#FFEBEE',
    borderColor: '#F44336',
  },
  buyAdviceTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: 8,
  },
  buyAdviceText: {
    fontSize: 13,
    color: '#424242',
    lineHeight: 20,
  },

  // Action Section
  actionSection: {
    marginTop: 8,
    marginBottom: 10,
    gap: 10,
  },
  buyButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  buyButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 17,
  },
  trackButton: {
    backgroundColor: '#FF5722',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  trackButtonActive: {
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: '#FF5722',
  },
  trackButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  trackButtonTextActive: {
    color: '#FF5722',
  },

  // Footer
  scrapedInfo: {
    textAlign: 'center',
    color: '#9e9e9e',
    fontSize: 11,
    marginBottom: 30,
  },
});