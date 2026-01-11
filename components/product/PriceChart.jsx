import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';

const PriceChart = ({ priceHistory, currentPrice, lowestPrice, highestPrice }) => {
  if (!priceHistory || priceHistory.length < 2) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No price history available</Text>
      </View>
    );
  }
  
  // Only use the last 30 price points to keep the chart clean
  const chartData = priceHistory.slice(-30);
  
  // Find min and max for scaling
  const minPrice = Math.min(...chartData.map(item => item.price));
  const maxPrice = Math.max(...chartData.map(item => item.price));
  const range = maxPrice - minPrice;
  
  // Chart dimensions
  const chartWidth = Dimensions.get('window').width - 32;
  const chartHeight = 180;
  const barWidth = chartWidth / chartData.length - 2;
  
  return (
    <View style={styles.container}>
      <View style={styles.chartContainer}>
        {/* Price bars */}
        <View style={styles.barsContainer}>
          {chartData.map((item, index) => {
            const heightPercent = range > 0 
              ? ((item.price - minPrice) / range) * 0.8
              : 0.5;
            const barHeight = chartHeight * heightPercent;
            
            return (
              <View 
                key={`bar-${index}`}
                style={[
                  styles.bar,
                  { 
                    height: barHeight, 
                    width: barWidth,
                    backgroundColor: item.price === lowestPrice ? '#4CAF50' : 
                                     item.price === currentPrice ? '#FF5722' : '#bdbdbd',
                  }
                ]}
              />
            );
          })}
        </View>
        
        {/* Price lines */}
        <View style={[styles.priceLine, { bottom: chartHeight * 0.05 }]}>
          <Text style={styles.priceLabel}>₹{Math.round(minPrice).toLocaleString()}</Text>
        </View>
        <View style={[styles.priceLine, { bottom: chartHeight * 0.95 }]}>
          <Text style={styles.priceLabel}>₹{Math.round(maxPrice).toLocaleString()}</Text>
        </View>
      </View>
      
      {/* Legend */}
      <View style={styles.legendContainer}>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, {backgroundColor: '#FF5722'}]} />
          <Text style={styles.legendText}>Current Price</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendColor, {backgroundColor: '#4CAF50'}]} />
          <Text style={styles.legendText}>Lowest Price</Text>
        </View>
      </View>
      
      {/* Price summary */}
      <View style={styles.summaryContainer}>
        <Text style={styles.summaryText}>
          Current: <Text style={styles.priceValue}>₹{currentPrice?.toLocaleString()}</Text>
        </Text>
        <Text style={styles.summaryText}>
          Lowest: <Text style={styles.priceValue}>₹{lowestPrice?.toLocaleString()}</Text>
        </Text>
        <Text style={styles.summaryText}>
          Highest: <Text style={styles.priceValue}>₹{highestPrice?.toLocaleString()}</Text>
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 16,
    marginBottom: 16,
  },
  chartContainer: {
    height: 180,
    marginBottom: 16,
    position: 'relative',
  },
  barsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: '100%',
    paddingBottom: 24,
  },
  bar: {
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  emptyContainer: {
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  emptyText: {
    color: '#757575',
  },
  priceLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#e0e0e0',
  },
  priceLabel: {
    position: 'absolute',
    left: 0,
    top: 3,
    fontSize: 10,
    color: '#9e9e9e',
  },
  legendContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendColor: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 4,
  },
  legendText: {
    fontSize: 12,
    color: '#212121',
  },
  summaryContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f5f5f5',
    padding: 8,
    borderRadius: 4,
  },
  summaryText: {
    fontSize: 12,
    color: '#757575',
  },
  priceValue: {
    color: '#212121',
    fontWeight: '500',
  }
});

export default PriceChart;