import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';

const BrandScroll = ({ brandName, products }) => {
  const handleProductPress = (product) => {
    router.push({
      pathname: "/product/[id]",
      params: { id: product.id }
    });
  };

  const getScoreColor = (score) => {
    if (score >= 80) return '#4CAF50';
    if (score >= 60) return '#FFC107';
    return '#F44336';
  };

  return (
    <View style={styles.container}>
      <Text style={styles.brandName}>{brandName}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {products.map((product) => (
          <TouchableOpacity
            key={product.id}
            style={styles.productCard}
            onPress={() => handleProductPress(product)}
          >
            <View style={styles.imageContainer}>
              <Image source={{ uri: product.image }} style={styles.image} contentFit="cover" />
              <View style={[styles.scoreContainer, { backgroundColor: getScoreColor(product.dealScore) }]}>
                <Text style={styles.scoreText}>{product.dealScore}</Text>
              </View>
            </View>
            <Text numberOfLines={2} style={styles.title}>{product.title}</Text>
            <View style={styles.priceContainer}>
              <Text style={styles.price}>₹{product.currentPrice.toLocaleString()}</Text>
              {product.mrp > product.currentPrice && (
                <Text style={styles.discount}>
                  {Math.round(((product.mrp - product.currentPrice) / product.mrp) * 100)}% off
                </Text>
              )}
            </View>
          </TouchableOpacity>
        ))}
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
  brandName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
    paddingHorizontal: 16,
    color: '#212121',
  },
  scrollContent: {
    paddingLeft: 16,
    paddingRight: 8,
  },
  productCard: {
    width: 150,
    marginRight: 12,
    backgroundColor: 'white',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#eee',
  },
  imageContainer: {
    position: 'relative',
    height: 150,
    width: '100%',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  scoreContainer: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 11,
  },
  title: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 8,
    marginBottom: 4,
    paddingHorizontal: 8,
    color: '#212121',
  },
  priceContainer: {
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  price: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#212121',
  },
  discount: {
    fontSize: 11,
    color: '#4CAF50',
    marginTop: 2,
  },
});

export default BrandScroll;