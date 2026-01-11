// components/common/ProductCard.jsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';

const ProductCard = ({ product, onPress, style = {} }) => {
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
    };
    return colors[platform?.toLowerCase()] || '#757575';
  };

  return (
    <TouchableOpacity style={[styles.card, style]} onPress={onPress}>
      <View style={styles.imageContainer}>
        <Image source={{ uri: product.image }} style={styles.image} contentFit="cover" />
        {product.dealScore && (
          <View style={[styles.scoreContainer, { backgroundColor: getScoreColor(product.dealScore) }]}>
            <Text style={styles.scoreText}>{product.dealScore}</Text>
          </View>
        )}
        <View style={[styles.platformBadge, { backgroundColor: getPlatformColor(product.platform) }]}>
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

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'white',
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 3,
  },
  imageContainer: {
    position: 'relative',
    height: 160,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  scoreContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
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
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderTopRightRadius: 8,
  },
  platformText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '600',
  },
  details: {
    padding: 10,
  },
  title: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 8,
    color: '#212121',
    lineHeight: 16,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  price: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#212121',
  },
  mrp: {
    fontSize: 12,
    color: '#757575',
    marginLeft: 8,
    textDecorationLine: 'line-through',
  },
  discount: {
    marginLeft: 8,
    color: '#4CAF50',
    fontWeight: 'bold',
    fontSize: 12,
  },
});

export default ProductCard;