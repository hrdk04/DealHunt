// services/affiliateService.js
// Affiliate link generation and tracking service
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking } from 'react-native';

// Affiliate IDs - Replace with your actual affiliate IDs after registration
export const AFFILIATE_IDS = {
  amazon: "your-tag-21", // Replace with your Amazon Associates tag
  flipkart: "your-affid", // Replace with your Flipkart Affiliate ID
  myntra: "your-id", // Replace with your Myntra Affiliate ID
  ajio: "your-id",
  meesho: "your-id",
  snapdeal: "your-id"
};

// Generate affiliate URL for a product
export const generateAffiliateUrl = (originalUrl, platform) => {
  if (!originalUrl || !platform) return originalUrl;
  
  try {
    const url = new URL(originalUrl);
    
    switch (platform.toLowerCase()) {
      case 'amazon':
        if (AFFILIATE_IDS.amazon && AFFILIATE_IDS.amazon !== "your-tag-21") {
          url.searchParams.set('tag', AFFILIATE_IDS.amazon);
        }
        break;
        
      case 'flipkart':
        if (AFFILIATE_IDS.flipkart && AFFILIATE_IDS.flipkart !== "your-affid") {
          url.searchParams.set('affid', AFFILIATE_IDS.flipkart);
        }
        break;
        
      case 'myntra':
        if (AFFILIATE_IDS.myntra && AFFILIATE_IDS.myntra !== "your-id") {
          url.searchParams.set('utm_source', 'affiliate');
          url.searchParams.set('utm_medium', 'affiliate');
          url.searchParams.set('affid', AFFILIATE_IDS.myntra);
        }
        break;
        
      case 'ajio':
        if (AFFILIATE_IDS.ajio && AFFILIATE_IDS.ajio !== "your-id") {
          url.searchParams.set('affid', AFFILIATE_IDS.ajio);
        }
        break;
        
      case 'meesho':
        if (AFFILIATE_IDS.meesho && AFFILIATE_IDS.meesho !== "your-id") {
          url.searchParams.set('affid', AFFILIATE_IDS.meesho);
        }
        break;
        
      case 'snapdeal':
        if (AFFILIATE_IDS.snapdeal && AFFILIATE_IDS.snapdeal !== "your-id") {
          url.searchParams.set('affid', AFFILIATE_IDS.snapdeal);
        }
        break;
    }
    
    return url.toString();
  } catch (error) {
    console.error('Error generating affiliate URL:', error);
    return originalUrl;
  }
};

// Track affiliate link click
export const trackAffiliateClick = async (productId, platform, productUrl) => {
  try {
    const clickData = {
      clickId: `click_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      productId,
      platform,
      affiliateUrl: generateAffiliateUrl(productUrl, platform),
      timestamp: new Date().toISOString(),
      sessionId: `session_${Date.now()}`,
      converted: false,
      commission: 0
    };
    
    // Store in AsyncStorage (can be sent to backend later)
    const existingClicks = await AsyncStorage.getItem('affiliateClicks');
    const clicks = existingClicks ? JSON.parse(existingClicks) : [];
    clicks.push(clickData);
    await AsyncStorage.setItem('affiliateClicks', JSON.stringify(clicks.slice(-100))); // Keep last 100 clicks
    
    console.log('Affiliate click tracked:', clickData.clickId);
    return clickData;
  } catch (error) {
    console.error('Error tracking affiliate click:', error);
    return null;
  }
};

// Get affiliate click statistics
export const getAffiliateStats = async () => {
  try {
    const clicksData = await AsyncStorage.getItem('affiliateClicks');
    const clicks = clicksData ? JSON.parse(clicksData) : [];
    
    const stats = {
      totalClicks: clicks.length,
      clicksByPlatform: {},
      recentClicks: clicks.slice(-10).reverse()
    };
    
    clicks.forEach(click => {
      stats.clicksByPlatform[click.platform] = (stats.clicksByPlatform[click.platform] || 0) + 1;
    });
    
    return stats;
  } catch (error) {
    console.error('Error getting affiliate stats:', error);
    return { totalClicks: 0, clicksByPlatform: {}, recentClicks: [] };
  }
};

// Open affiliate link in browser
export const openAffiliateLink = async (productUrl, platform, productId) => {
  try {
    // Track the click
    await trackAffiliateClick(productId, platform, productUrl);
    
    // Generate affiliate URL
    const affiliateUrl = generateAffiliateUrl(productUrl, platform);
    
    // Open in external browser using Linking
    const canOpen = await Linking.canOpenURL(affiliateUrl);
    if (canOpen) {
      await Linking.openURL(affiliateUrl);
    } else {
      // Fallback to original URL
      await Linking.openURL(productUrl);
    }
    
    return affiliateUrl;
  } catch (error) {
    console.error('Error opening affiliate link:', error);
    // Fallback to original URL
    try {
      await Linking.openURL(productUrl);
    } catch (fallbackError) {
      console.error('Error opening fallback URL:', fallbackError);
    }
    return productUrl;
  }
};
