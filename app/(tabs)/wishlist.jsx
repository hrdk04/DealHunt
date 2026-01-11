import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { getTrackedProducts } from '../../services/trackingService';
import { getProductById } from '../../services/productService';

// Define ProductCard component directly in this file
const ProductCard = ({ product, onPress }) => {
  if (!product) return null;
  
  const discount = product.mrp > 0 ? Math.round(((product.mrp - product.currentPrice) / product.mrp) * 100) : 0;
  
  const getScoreColor = (score) => {
    if (score >= 80) return '#4CAF50';
    if (score >= 60) return '#FFC107';
    return '#F44336';
  };

  return (
    <TouchableOpacity style={styles.card} onPress={onPress}>
      <View style={styles.imageContainer}>
        <Image source={{ uri: product.image }} style={styles.image} contentFit="cover" />
        {product.dealScore && (
          <View style={[styles.scoreContainer, { backgroundColor: getScoreColor(product.dealScore) }]}>
            <Text style={styles.scoreText}>{product.dealScore}</Text>
          </View>
        )}
        <View style={styles.platformBadge}>
          <Text style={styles.platformText}>
            {product.platform?.charAt(0).toUpperCase() + product.platform?.slice(1) || 'Shop'}
          </Text>
        </View>
      </View>
      
      <View style={styles.details}>
        <Text numberOfLines={2} style={styles.title}>{product.title}</Text>
        
        <View style={styles.priceRow}>
          <Text style={styles.price}>₹{product.currentPrice?.toLocaleString()}</Text>
          {product.mrp > product.currentPrice && (
            <Text style={styles.mrp}>₹{product.mrp?.toLocaleString()}</Text>
          )}
          {discount > 0 && (
            <Text style={styles.discount}>{discount}% off</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default function WishlistScreen() {
  const [wishlistItems, setWishlistItems] = useState([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const loadWishlist = async () => {
      try {
        setLoading(true);
        
        // Get tracking information
        const trackings = await getTrackedProducts();
        
        // Load product details for each tracking
        const products = [];
        for (const tracking of trackings) {
          try {
            const product = await getProductById(tracking.productId);
            products.push({
              ...product,
              wishlistId: tracking.id,
              targetPrice: tracking.targetPrice
            });
          } catch (error) {
            console.error(`Error loading product ${tracking.productId}:`, error);
          }
        }
        
        setWishlistItems(products);
      } catch (error) {
        console.error("Error loading wishlist:", error);
      } finally {
        setLoading(false);
      }
    };
    
    loadWishlist();
  }, []);
  
  const handleProductPress = (product) => {
    router.push({
      pathname: "/product/[id]",
      params: { id: product.id, url: product.url }
    });
  };
  
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF5722" />
        <Text style={styles.loadingText}>Loading your tracked products...</Text>
      </View>
    );
  }

  if (wishlistItems.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>
          Your wishlist is empty.
        </Text>
        <Text style={styles.emptySubtext}>
          Track products to get price alerts and deals
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={wishlistItems}
        keyExtractor={(item) => item.id || Math.random().toString()}
        renderItem={({ item }) => (
          <ProductCard 
            product={item} 
            onPress={() => handleProductPress(item)}
          />
        )}
        contentContainerStyle={styles.productList}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 10,
    color: '#757575',
  },
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  productList: {
    padding: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#212121',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#757575',
    textAlign: 'center',
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  imageContainer: {
    position: 'relative',
    height: 180,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  scoreContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  platformBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  platformText: {
    color: 'white',
    fontSize: 12,
  },
  details: {
    padding: 12,
  },
  title: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  price: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#212121',
  },
  mrp: {
    fontSize: 14,
    color: '#757575',
    marginLeft: 8,
    textDecorationLine: 'line-through',
  },
  discount: {
    marginLeft: 8,
    color: '#4CAF50',
    fontWeight: 'bold',
  },
});