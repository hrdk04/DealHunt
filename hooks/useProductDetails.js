// hooks/useProductDetails.js
import { useState, useEffect } from 'react';
import { fetchProductByUrl } from '../services/apiService';

export function useProductDetails(url) {
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchProduct = async () => {
    if (!url) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const data = await fetchProductByUrl(url);
      setProduct(data);
    } catch (err) {
      console.error('Failed to fetch product:', err);
      setError(err.message || 'Failed to fetch product details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProduct();
  }, [url]);

  return { 
    product, 
    loading, 
    error, 
    refetch: fetchProduct 
  };
}