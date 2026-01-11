// app/(tabs)/index.jsx
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useEffect, useState, useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PlatformScroll from '../../components/common/PlatformScroll';
import { getTrendingByPlatform, refreshTrending } from '../../services/apiService';
import { parseProductUrl } from '../../services/urlParserService';

// Product Card component
const ProductCard = ({ product, onPress }) => {
  if (!product) return null;
  
  const discount = product.mrp > 0 ? Math.round(((product.mrp - product.currentPrice) / product.mrp) * 100) : 0;
  
  const getScoreColor = (score) => {
    if (score >= 80) return '#4CAF50';
    if (score >= 60) return '#FFC107';
    return '#F44336';
  };

  const getPlatformColor = (platform) => {
    const colors = {
      amazon: '#FF9900',
      flipkart: '#2874F0',
      myntra: '#FF3F6C'
    };
    return colors[platform?.toLowerCase()] || '#757575';
  };

  return (
    <TouchableOpacity style={styles.card} onPress={onPress}>
      <View style={styles.imageContainer}>
        <Image 
          source={{ uri: product.image }} 
          style={styles.image} 
          contentFit="cover"
        />
        {product.dealScore > 0 && (
          <View style={[styles.scoreContainer, { backgroundColor: getScoreColor(product.dealScore) }]}>
            <Text style={styles.scoreText}>{product.dealScore}</Text>
          </View>
        )}
        <View style={[styles.platformBadge, { backgroundColor: getPlatformColor(product.platform) }]}>
          <Text style={styles.platformText}>
            {product.platform?.charAt(0).toUpperCase() + product.platform?.slice(1)}
          </Text>
        </View>
      </View>
      
      <View style={styles.details}>
        <Text numberOfLines={2} style={styles.title}>{product.title}</Text>
        
        <View style={styles.priceRow}>
          <Text style={styles.price}>₹{product.currentPrice?.toLocaleString() || '0'}</Text>
          {product.mrp > product.currentPrice && (
            <Text style={styles.mrp}>₹{product.mrp?.toLocaleString()}</Text>
          )}
          {discount > 0 && (
            <Text style={styles.discount}>{discount}% off</Text>
          )}
        </View>

        {product.rating > 0 && (
          <View style={styles.ratingContainer}>
            <Text style={styles.ratingText}>⭐ {product.rating}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

export default function HomeScreen() {
  const [searchInput, setSearchInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [trendingProducts, setTrendingProducts] = useState({ Amazon: [], Flipkart: [] });
  const [loadingTrending, setLoadingTrending] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [trendingError, setTrendingError] = useState(null);

  useEffect(() => {
    loadTrendingProducts();
  }, []);

  const loadTrendingProducts = async () => {
    try {
      setLoadingTrending(true);
      setTrendingError(null);
      
      const trending = await getTrendingByPlatform();
      setTrendingProducts(trending);
      
      const totalProducts = (trending.Amazon?.length || 0) + (trending.Flipkart?.length || 0);
      
      if (totalProducts === 0) {
        setTrendingError('No products found. Make sure backend is running on port 3001.');
      }
    } catch (error) {
      console.error('Error loading trending:', error);
      setTrendingError('Failed to connect to server. Is the backend running?');
    } finally {
      setLoadingTrending(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshTrending();
      await loadTrendingProducts();
    } catch (error) {
      console.error('Refresh error:', error);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handleSearch = async () => {
    const input = searchInput.trim();
    
    if (!input) {
      Alert.alert('Error', 'Please enter a product URL');
      return;
    }
    
    setSearching(true);
    
    try {
      if (input.includes('amazon') || input.includes('flipkart') || input.includes('http')) {
        let url = input;
        if (!url.startsWith('http')) {
          url = 'https://' + url;
        }
        
        const { productId, platform } = parseProductUrl(url);
        
        if (!productId || !platform) {
          Alert.alert('Invalid URL', 'Please enter a valid Amazon or Flipkart product URL.');
          setSearching(false);
          return;
        }
        
        router.push({
          pathname: '/product/[id]',
          params: { 
            id: productId,
            url: encodeURIComponent(url)
          }
        });
      } else {
        router.push({
          pathname: '/search',
          params: { query: input }
        });
      }
    } catch (error) {
      console.error('Search error:', error);
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  
  const handleProductPress = (product) => {
    // Make sure we have the product URL
    const productUrl = product.url || '';
    
    router.push({
      pathname: '/product/[id]',
      params: { 
        id: product.id,
        url: productUrl ? encodeURIComponent(productUrl) : '',
        platform: product.platform || ''
      }
    });
  };

  const renderTrendingSection = () => {
    if (loadingTrending) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF5722" />
          <Text style={styles.loadingText}>Fetching live product data...</Text>
          <Text style={styles.loadingSubtext}>Scraping from Amazon & Flipkart</Text>
        </View>
      );
    }

    if (trendingError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorText}>{trendingError}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadTrendingProducts}>
            <Text style={styles.retryText}>🔄 Retry</Text>
          </TouchableOpacity>
          <Text style={styles.helpText}>
            Run: cd backend && npm start
          </Text>
        </View>
      );
    }

    const hasTrending = (trendingProducts.Amazon?.length > 0) || (trendingProducts.Flipkart?.length > 0);

    if (!hasTrending) {
      return (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No products available</Text>
          <Text style={styles.emptySubtext}>Pull down to refresh</Text>
        </View>
      );
    }

    return (
      <View>
        {trendingProducts.Amazon?.length > 0 && (
          <PlatformScroll 
            platformName="Amazon"
            products={trendingProducts.Amazon}
          />
        )}
        {trendingProducts.Flipkart?.length > 0 && (
          <PlatformScroll 
            platformName="Flipkart"
            products={trendingProducts.Flipkart}
          />
        )}
      </View>
    );
  };

  const getTopDeals = () => {
    const allProducts = [
      ...(trendingProducts.Amazon || []),
      ...(trendingProducts.Flipkart || [])
    ];
    
    return allProducts
      .sort((a, b) => (b.dealScore || 0) - (a.dealScore || 0))
      .slice(0, 6);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Paste Amazon/Flipkart product URL..."
          value={searchInput}
          onChangeText={setSearchInput}
          editable={!searching}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={handleSearch}
        />
        <TouchableOpacity 
          style={[styles.searchButton, searching && styles.searchButtonDisabled]} 
          onPress={handleSearch}
          disabled={searching}
        >
          {searching ? (
            <ActivityIndicator color="white" size="small" />
          ) : (
            <Text style={styles.searchButtonText}>Go</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.welcomeBox}>
        <Text style={styles.welcomeText}>🎯 Live Price Comparison</Text>
        <Text style={styles.welcomeSubtext}>
          Real-time data scraped from Amazon & Flipkart
        </Text>
      </View>

      <FlatList
        data={[]}
        renderItem={null}
        ListHeaderComponent={() => (
          <>
            <Text style={styles.sectionTitle}>🔥 Trending Now</Text>
            {renderTrendingSection()}
          </>
        )}
        ListFooterComponent={() => {
          const topDeals = getTopDeals();
          if (topDeals.length === 0) return <View style={styles.bottomSpacing} />;
          
          return (
            <>
              <Text style={styles.sectionTitle}>🏷️ Best Deals</Text>
              <View style={styles.productList}>
                {topDeals.map((item) => (
                  <ProductCard 
                    key={`${item.platform}-${item.id}`}
                    product={item} 
                    onPress={() => handleProductPress(item)}
                  />
                ))}
              </View>
              <View style={styles.bottomSpacing} />
            </>
          );
        }}
        keyExtractor={(item, index) => index.toString()}
        style={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#FF5722']}
            tintColor="#FF5722"
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContainer: {
    flex: 1,
  },
  searchContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  searchInput: {
    flex: 1,
    height: 46,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 15,
    backgroundColor: '#fafafa',
  },
  searchButton: {
    marginLeft: 10,
    backgroundColor: '#FF5722',
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    minWidth: 60,
  },
  searchButtonDisabled: {
    backgroundColor: '#ffab91',
  },
  searchButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  welcomeBox: {
    backgroundColor: '#E3F2FD',
    padding: 14,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
  },
  welcomeText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1565C0',
  },
  welcomeSubtext: {
    fontSize: 13,
    color: '#1976D2',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: 'white',
    marginTop: 10,
    color: '#212121',
  },
  loadingContainer: {
    padding: 50,
    alignItems: 'center',
    backgroundColor: 'white',
  },
  loadingText: {
    marginTop: 14,
    color: '#424242',
    fontSize: 15,
    fontWeight: '500',
  },
  loadingSubtext: {
    marginTop: 6,
    color: '#757575',
    fontSize: 13,
  },
  errorContainer: {
    padding: 30,
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    margin: 16,
    borderRadius: 12,
  },
  errorIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  errorText: {
    color: '#E65100',
    textAlign: 'center',
    marginBottom: 16,
    fontSize: 14,
    lineHeight: 20,
  },
  retryButton: {
    backgroundColor: '#FF5722',
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  retryText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 15,
  },
  helpText: {
    marginTop: 16,
    color: '#757575',
    fontSize: 12,
    fontFamily: 'monospace',
    backgroundColor: '#f5f5f5',
    padding: 8,
    borderRadius: 4,
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    backgroundColor: 'white',
  },
  emptyText: {
    color: '#757575',
    fontSize: 16,
  },
  emptySubtext: {
    color: '#9e9e9e',
    fontSize: 13,
    marginTop: 6,
  },
  productList: {
    padding: 16,
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 4,
  },
  imageContainer: {
    position: 'relative',
    height: 180,
    backgroundColor: '#f5f5f5',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  scoreContainer: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 14,
  },
  platformBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderTopRightRadius: 10,
  },
  platformText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  details: {
    padding: 14,
  },
  title: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 10,
    color: '#212121',
    lineHeight: 20,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  price: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212121',
  },
  mrp: {
    fontSize: 14,
    color: '#9e9e9e',
    marginLeft: 10,
    textDecorationLine: 'line-through',
  },
  discount: {
    marginLeft: 10,
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 14,
  },
  ratingContainer: {
    marginTop: 8,
  },
  ratingText: {
    fontSize: 13,
    color: '#757575',
  },
  bottomSpacing: {
    height: 30,
  },
});