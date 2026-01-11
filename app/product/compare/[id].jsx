// app/product/compare/[id].jsx
import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function CompareProductScreen() {
  const { id, url, productTitle, currentPrice, platform, comparisonResults } = useLocalSearchParams();
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [productsToCompare, setProductsToCompare] = useState([]);

  useEffect(() => {
    try {
      if (!comparisonResults) {
        throw new Error('No comparison data provided');
      }
      const parsedResults = JSON.parse(comparisonResults);
      if (!Array.isArray(parsedResults) || parsedResults.length === 0) {
        throw new Error('Invalid or empty comparison data');
      }
      setProductsToCompare(parsedResults);
      setLoading(false);
    } catch (e) {
      console.error('Error parsing comparison results:', e);
      setError('Failed to load comparison data. Please try again from the product page.');
      setLoading(false);
    }
  }, [comparisonResults]);

  const getPlatformColor = (plt) => {
    const colors = { amazon: '#FF9900', flipkart: '#2874F0' };
    return colors[plt?.toLowerCase()] || '#757575';
  };

  const getPlatformLogo = (plt) => {
    const logos = {
      amazon: 'https://m.media-amazon.com/images/G/31/social_share/amazon_logo._CB634460029_.png',
      flipkart: 'https://static-assets-web.flixcart.com/batman-gambit/fk-cp-zion/img/fkheader_e3956f.png'
    };
    return logos[plt?.toLowerCase()] || '';
  };

  const handleBuyNow = (buyUrl) => {
    if (buyUrl) {
      Linking.openURL(buyUrl).catch(() => {
        Alert.alert('Error', 'Could not open link');
      });
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#FF5722" />
        <Text style={styles.loadingText}>Loading Comparisons...</Text>
      </View>
    );
  }

  if (error || productsToCompare.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorIcon}>⚠️</Text>
        <Text style={styles.errorText}>{error || 'No detailed comparison data available.'}</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>← Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const originalProductPrice = parseFloat(currentPrice);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Detailed Comparison' }} />
      
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Compare: {productTitle}</Text>
        <Text style={styles.headerSubtitle}>Your current price: ₹{originalProductPrice?.toLocaleString()}</Text>
      </View>

      <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.comparisonList}>
          {productsToCompare.map((product, index) => (
            <View key={product.id || index} style={styles.productCard}>
              <View style={styles.cardHeader}>
                <Image source={{ uri: getPlatformLogo(product.platform) }} style={styles.platformLogo} />
                <View style={[styles.platformBadge, { backgroundColor: getPlatformColor(product.platform) }]}>
                  <Text style={styles.platformBadgeText}>{product.platform?.toUpperCase()}</Text>
                </View>
              </View>

              <Image 
                source={{ uri: product.image }} 
                style={styles.productImage} 
                contentFit="contain"
              />
              <Text style={styles.productTitleItem} numberOfLines={2}>{product.title}</Text>
              
              <View style={styles.priceRow}>
                <Text style={styles.productPrice}>₹{product.currentPrice?.toLocaleString()}</Text>
                {product.mrp > product.currentPrice && (
                  <Text style={styles.productMRP}>₹{product.mrp?.toLocaleString()}</Text>
                )}
              </View>

              <View style={styles.detailsGrid}>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Rating</Text>
                  <Text style={styles.detailValue}>⭐ {product.rating || 'N/A'}</Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Price Diff</Text>
                  <Text style={[
                    styles.detailValue,
                    product.priceDiff < 0 ? styles.textGreen : product.priceDiff > 0 ? styles.textRed : styles.textGray
                  ]}>
                    {product.priceDiff < 0 ? '↓ ₹' + Math.abs(product.priceDiff).toLocaleString() : 
                     product.priceDiff > 0 ? '↑ ₹' + product.priceDiff.toLocaleString() : 'Same'}
                  </Text>
                </View>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Deal Score</Text>
                  <Text style={styles.detailValue}>{product.dealScore || 'N/A'}</Text>
                </View>
              </View>

              <View style={styles.whyPreferred}>
                <Text style={styles.whyPreferredTitle}>Why This Platform?</Text>
                <Text style={styles.whyPreferredText}>
                  {product.priceDiff < 0 
                    ? `This is ₹${Math.abs(product.priceDiff).toLocaleString()} cheaper than your current price.`
                    : product.rating > 4.0 
                    ? 'Higher user rating and trust factor.'
                    : 'Direct seller with warranty assurance.'}
                </Text>
              </View>

              <TouchableOpacity 
                style={styles.buyButton}
                onPress={() => handleBuyNow(product.url)}
              >
                <Text style={styles.buyButtonText}>🛒 Buy from {product.platform?.toUpperCase()}</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f0f0',
  },
  scrollContainer: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
  },
  loadingText: {
    marginTop: 10,
    color: '#757575',
  },
  errorIcon: {
    fontSize: 50,
    marginBottom: 10,
  },
  errorText: {
    color: '#F44336',
    textAlign: 'center',
    marginBottom: 20,
  },
  backButton: {
    padding: 10,
  },
  backButtonText: {
    color: '#2196F3',
    fontWeight: 'bold',
  },
  header: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 10,
    margin: 10,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212121',
    textAlign: 'center',
    marginBottom: 5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#757575',
  },
  comparisonList: {
    padding: 10,
    gap: 10,
  },
  productCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  platformLogo: {
    width: 70,
    height: 25,
    resizeMode: 'contain',
  },
  platformBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 5,
  },
  platformBadgeText: {
    color: 'white',
    fontSize: 11,
    fontWeight: 'bold',
  },
  productImage: {
    width: '100%',
    height: 120,
    resizeMode: 'contain',
    marginBottom: 10,
  },
  productTitleItem: {
    fontSize: 14,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 10,
    textAlign: 'center',
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  productPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212121',
    marginRight: 10,
  },
  productMRP: {
    fontSize: 14,
    color: '#757575',
    textDecorationLine: 'line-through',
  },
  detailsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    backgroundColor: '#FAFAFA',
    padding: 10,
    borderRadius: 8,
  },
  detailItem: {
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 11,
    color: '#757575',
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#212121',
  },
  whyPreferred: {
    backgroundColor: '#E3F2FD',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
  },
  whyPreferredTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1565C0',
    marginBottom: 4,
  },
  whyPreferredText: {
    fontSize: 12,
    color: '#0D47A1',
    lineHeight: 18,
  },
  buyButton: {
    backgroundColor: '#FF5722',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  buyButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 15,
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
});
