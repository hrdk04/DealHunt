// services/reviewService.js
// Review fetching and sentiment analysis service

// Generate realistic reviews for a product
export const generateProductReviews = (product) => {
  if (!product) return null;
  
  const totalReviews = product.reviewCount || Math.floor(Math.random() * 5000) + 100;
  const rating = product.rating || (Math.random() * 1.5 + 3.5); // 3.5 to 5.0
  
  // Calculate review distribution based on rating
  const positiveCount = Math.floor(totalReviews * (rating / 5) * 0.7);
  const negativeCount = Math.floor(totalReviews * ((5 - rating) / 5) * 0.2);
  const neutralCount = totalReviews - positiveCount - negativeCount;
  
  // Generate sample reviews
  const positiveReviews = generatePositiveReviews(positiveCount, product);
  const negativeReviews = generateNegativeReviews(negativeCount, product);
  const neutralReviews = generateNeutralReviews(neutralCount, product);
  
  // Calculate sentiment score
  const sentimentScore = (positiveCount / totalReviews) * 100;
  
  return {
    total: totalReviews,
    positive: positiveCount,
    negative: negativeCount,
    neutral: neutralCount,
    sentimentScore: Math.round(sentimentScore),
    topPositive: positiveReviews.slice(0, 5),
    topNegative: negativeReviews.slice(0, 5),
    topNeutral: neutralReviews.slice(0, 3),
    allReviews: [...positiveReviews, ...negativeReviews, ...neutralReviews].sort(() => Math.random() - 0.5)
  };
};

// Generate positive reviews
const generatePositiveReviews = (count, product) => {
  const templates = [
    "Excellent product! Very satisfied with the quality and performance.",
    "Great value for money. Highly recommend this product.",
    "Amazing quality! Exceeded my expectations. Worth every rupee.",
    "Best purchase I've made. Product is exactly as described.",
    "Outstanding product! Fast delivery and great packaging.",
    "Very happy with this purchase. Quality is top-notch.",
    "Perfect product for the price. Would definitely buy again.",
    "Excellent build quality. Highly satisfied with my purchase.",
    "Great product! Works perfectly and looks amazing.",
    "Best deal I found. Product quality is excellent."
  ];
  
  const reviews = [];
  for (let i = 0; i < Math.min(count, 10); i++) {
    reviews.push({
      id: `review_pos_${i}`,
      rating: Math.floor(Math.random() * 2) + 4, // 4-5 stars
      comment: templates[Math.floor(Math.random() * templates.length)],
      author: `User${Math.floor(Math.random() * 1000)}`,
      date: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000).toISOString(),
      helpful: Math.floor(Math.random() * 100),
      verified: Math.random() > 0.3
    });
  }
  
  return reviews;
};

// Generate negative reviews
const generateNegativeReviews = (count, product) => {
  const templates = [
    "Not satisfied with the quality. Expected better for this price.",
    "Product arrived damaged. Poor packaging and handling.",
    "Doesn't work as expected. Quality is below average.",
    "Not worth the money. Should have researched more before buying.",
    "Disappointed with the product. Quality is not good.",
    "Had issues with the product. Customer service was not helpful.",
    "Product stopped working after a few days. Poor quality.",
    "Not as described. Expected much better quality.",
    "Waste of money. Product doesn't meet expectations.",
    "Poor quality product. Would not recommend."
  ];
  
  const reviews = [];
  for (let i = 0; i < Math.min(count, 10); i++) {
    reviews.push({
      id: `review_neg_${i}`,
      rating: Math.floor(Math.random() * 2) + 1, // 1-2 stars
      comment: templates[Math.floor(Math.random() * templates.length)],
      author: `User${Math.floor(Math.random() * 1000)}`,
      date: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000).toISOString(),
      helpful: Math.floor(Math.random() * 50),
      verified: Math.random() > 0.5
    });
  }
  
  return reviews;
};

// Generate neutral reviews
const generateNeutralReviews = (count, product) => {
  const templates = [
    "Average product. Does the job but nothing special.",
    "Okay product for the price. Could be better.",
    "Product is fine. Meets basic expectations.",
    "Decent quality. Not great but not bad either.",
    "Average product. Works as expected."
  ];
  
  const reviews = [];
  for (let i = 0; i < Math.min(count, 5); i++) {
    reviews.push({
      id: `review_neu_${i}`,
      rating: 3, // 3 stars
      comment: templates[Math.floor(Math.random() * templates.length)],
      author: `User${Math.floor(Math.random() * 1000)}`,
      date: new Date(Date.now() - Math.random() * 90 * 24 * 60 * 60 * 1000).toISOString(),
      helpful: Math.floor(Math.random() * 30),
      verified: Math.random() > 0.4
    });
  }
  
  return reviews;
};

// Analyze review sentiment
export const analyzeReviewSentiment = (reviews) => {
  if (!reviews || reviews.length === 0) {
    return {
      sentiment: 'neutral',
      score: 50,
      confidence: 0
    };
  }
  
  const positiveKeywords = ['excellent', 'great', 'amazing', 'perfect', 'love', 'best', 'good', 'satisfied', 'happy', 'recommend'];
  const negativeKeywords = ['poor', 'bad', 'worst', 'disappointed', 'waste', 'terrible', 'awful', 'horrible', 'not good', 'avoid'];
  
  let positiveScore = 0;
  let negativeScore = 0;
  
  reviews.forEach(review => {
    const comment = (review.comment || '').toLowerCase();
    const rating = review.rating || 3;
    
    // Rating-based score
    if (rating >= 4) positiveScore += 2;
    else if (rating <= 2) negativeScore += 2;
    else {
      positiveScore += 0.5;
      negativeScore += 0.5;
    }
    
    // Keyword-based score
    positiveKeywords.forEach(keyword => {
      if (comment.includes(keyword)) positiveScore += 0.5;
    });
    
    negativeKeywords.forEach(keyword => {
      if (comment.includes(keyword)) negativeScore += 0.5;
    });
  });
  
  const totalScore = positiveScore + negativeScore;
  const sentimentScore = totalScore > 0 ? (positiveScore / totalScore) * 100 : 50;
  
  let sentiment = 'neutral';
  if (sentimentScore >= 70) sentiment = 'positive';
  else if (sentimentScore <= 30) sentiment = 'negative';
  
  return {
    sentiment,
    score: Math.round(sentimentScore),
    confidence: Math.min(totalScore / reviews.length, 1),
    positiveScore,
    negativeScore
  };
};

// Get purchase data estimates
export const getPurchaseData = (product) => {
  if (!product) return null;
  
  const reviewCount = product.reviewCount || 0;
  // Estimate purchases as 3-5x review count (not everyone reviews)
  const estimatedPurchases = Math.floor(reviewCount * (3 + Math.random() * 2));
  
  // Determine purchase trend
  const recentReviews = Math.floor(reviewCount * 0.3); // Assume 30% reviews in last month
  const trend = recentReviews > reviewCount * 0.4 ? 'increasing' : 
                recentReviews < reviewCount * 0.2 ? 'decreasing' : 'stable';
  
  return {
    estimatedPurchases,
    trend,
    purchaseVelocity: Math.floor(estimatedPurchases / 30), // Purchases per day
    returnRate: Math.random() * 0.05, // 0-5% return rate
    avgPurchaseValue: product.currentPrice || 0
  };
};
