// components/common/PlatformScroll.jsx
import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';

const platformColors = {
  Amazon: '#FF9900',
  Flipkart: '#2874F0',
  amazon: '#FF9900',
  flipkart: '#2874F0',
};

const PlatformScroll = ({ platformName, products }) => {
  const handleProductPress = (product) => {
    const productUrl = product.url || '';
    
    router.push({
      pathname: '/product/[id]',
      params: { 
        id: product.id,
        url: productUrl ? encodeURIComponent(productUrl) : '',
        platform: product.platform || platformName.toLowerCase()
      }
    });
  };

  const getScoreColor = (score) => {
    if (score >= 80) return '#4CAF50';
    if (score >= 60) return '#FFC107';
    return '#F44336';
  };

  const platformColor = platformColors[platformName] || '#757575';

  if (!products || products.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <View style={[styles.platformIndicator, { backgroundColor: platformColor }]} />
        <Text style={styles.platformName}>{platformName}</Text>
        <Text style={styles.productCount}>{products.length} products</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {products.map((product, index) => {
          const discount = product.mrp > product.currentPrice 
            ? Math.round(((product.mrp - product.currentPrice) / product.mrp) * 100) 
            : 0;

          return (
            <TouchableOpacity
              key={`${product.id}-${index}`}
              style={styles.productCard}
              onPress={() => handleProductPress(product)}
            >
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
              </View>
              
              <View style={styles.infoContainer}>
                <Text numberOfLines={2} style={styles.title}>{product.title}</Text>
                
                <View style={styles.priceContainer}>
                  <Text style={styles.price}>₹{product.currentPrice?.toLocaleString()}</Text>
                </View>
                
                {discount > 0 && (
                  <View style={styles.discountContainer}>
                    <Text style={styles.mrp}>₹{product.mrp?.toLocaleString()}</Text>
                    <Text style={styles.discount}>{discount}% off</Text>
                  </View>
                )}

                {product.rating > 0 && (
                  <Text style={styles.rating}>⭐ {product.rating}</Text>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
    backgroundColor: 'white',
    paddingVertical: 12,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  platformIndicator: {
    width: 4,
    height: 20,
    borderRadius: 2,
    marginRight: 10,
  },
  platformName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212121',
    flex: 1,
  },
  productCount: {
    fontSize: 12,
    color: '#757575',
  },
  scrollContent: {
    paddingLeft: 16,
    paddingRight: 8,
  },
  productCard: {
    width: 160,
    marginRight: 12,
    backgroundColor: 'white',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#eee',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  imageContainer: {
    position: 'relative',
    height: 160,
    width: '100%',
    backgroundColor: '#f5f5f5',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  scoreContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
  },
  infoContainer: {
    padding: 10,
  },
  title: {
    fontSize: 12,
    fontWeight: '500',
    color: '#212121',
    marginBottom: 6,
    lineHeight: 16,
    height: 32,
  },
  priceContainer: {
    marginBottom: 2,
  },
  price: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#212121',
  },
  discountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mrp: {
    fontSize: 11,
    color: '#757575',
    textDecorationLine: 'line-through',
    marginRight: 6,
  },
  discount: {
    fontSize: 11,
    color: '#4CAF50',
    fontWeight: '600',
  },
  rating: {
    fontSize: 11,
    color: '#757575',
    marginTop: 4,
  },
});

export default PlatformScroll;