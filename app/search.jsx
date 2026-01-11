// app/search.jsx
import React, { useState, useEffect } from 'react';
import { 
  View, Text, StyleSheet, FlatList, ActivityIndicator, 
  SafeAreaView, TouchableOpacity
} from 'react-native';
import { useLocalSearchParams, Stack, router } from 'expo-router';
import { searchProducts } from '../services/apiService';
import ProductCard from '../components/common/ProductCard';

export default function SearchScreen() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const params = useLocalSearchParams();
  const { platform, query, title } = params;
  
  useEffect(() => {
    const performSearch = async () => {
      try {
        setLoading(true);
        setError(null);
        
        let searchResults;
        
        if (query) {
          // Search by query
          searchResults = await searchProducts(query, platform);
        } else if (platform) {
          // For platform browsing, use a common search term like "phone" to get results
          // This is a workaround since we don't have a dedicated browse API
          searchResults = await searchProducts('phone', platform);
        } else {
          throw new Error('No search parameters provided');
        }
        
        // Format results to flat array
        let flatResults = [];
        
        if (platform) {
          // If platform specified, get the results for that platform
          // Make sure to handle capitalization correctly (Amazon vs amazon)
          const platformKey = Object.keys(searchResults).find(
            key => key.toLowerCase() === platform.toLowerCase()
          );
          
          if (platformKey && Array.isArray(searchResults[platformKey])) {
            flatResults = searchResults[platformKey];
          }
        } else {
          // Otherwise, combine all platforms
          Object.keys(searchResults).forEach(key => {
            if (Array.isArray(searchResults[key])) {
              flatResults = [...flatResults, ...searchResults[key]];
            }
          });
        }
        
        setResults(flatResults);
      } catch (err) {
        console.error('Search error:', err);
        setError('Failed to load search results. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    
    performSearch();
  }, [platform, query]);
  
  const handleProductPress = (product) => {
    router.push({
      pathname: "/product/[id]",
      params: { id: product.id, url: product.url }
    });
  };
  
  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen 
        options={{ 
          title: title || 
            (query ? `Search: ${query}` : 
             platform ? `${platform.charAt(0).toUpperCase() + platform.slice(1)} Products` : 
             'Search Results'),
          headerBackTitle: 'Back'
        }} 
      />
      
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF5722" />
          <Text style={styles.loadingText}>Loading products...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity 
            style={styles.retryButton}
            onPress={() => router.back()}
          >
            <Text style={styles.retryText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => `${item.platform}-${item.id}`}
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              onPress={() => handleProductPress(item)}
              style={styles.productCard}
            />
          )}
          numColumns={2}
          contentContainerStyle={styles.resultsContainer}
          ListEmptyComponent={
            <Text style={styles.noResultsText}>
              No products found. Try a different search.
            </Text>
          }
          ListHeaderComponent={
            <View style={styles.resultsHeader}>
              <Text style={styles.resultsCount}>
                {results.length} products found
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    color: '#757575',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    color: '#F44336',
    marginBottom: 20,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#FF5722',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 5,
  },
  retryText: {
    color: 'white',
    fontWeight: 'bold',
  },
  resultsContainer: {
    padding: 10,
  },
  resultsHeader: {
    padding: 10,
    backgroundColor: 'white',
    marginBottom: 10,
    borderRadius: 8,
  },
  resultsCount: {
    fontSize: 14,
    color: '#757575',
  },
  productCard: {
    flex: 1,
    margin: 6,
    maxWidth: '48%',
  },
  noResultsText: {
    textAlign: 'center',
    padding: 20,
    color: '#757575',
  },
});