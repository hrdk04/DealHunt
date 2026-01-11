// hooks/useAuth.js
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';

const AUTH_KEY = 'dealhunt_auth';

export function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check for existing session on mount
  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const authData = await AsyncStorage.getItem(AUTH_KEY);
      if (authData) {
        setUser(JSON.parse(authData));
      } else {
        // Auto-login as guest
        const guestUser = {
          uid: 'guest_' + Date.now(),
          email: 'guest@dealhunt.app',
          displayName: 'Guest User',
          isGuest: true
        };
        setUser(guestUser);
      }
    } catch (error) {
      console.error('Auth check error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Login function
  const login = async (email, password) => {
    try {
      // For now, create a mock user
      const userData = {
        uid: 'user_' + Date.now(),
        email,
        displayName: email.split('@')[0],
        isGuest: false
      };
      
      await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(userData));
      setUser(userData);
      router.replace('/');
      return true;
    } catch (error) {
      console.error('Login error:', error);
      throw new Error('Login failed');
    }
  };

  // Register function
  const register = async (email, password, displayName) => {
    try {
      const userData = {
        uid: 'user_' + Date.now(),
        email,
        displayName,
        isGuest: false
      };
      
      await AsyncStorage.setItem(AUTH_KEY, JSON.stringify(userData));
      setUser(userData);
      router.replace('/');
      return true;
    } catch (error) {
      console.error('Register error:', error);
      throw new Error('Registration failed');
    }
  };

  // Logout function
  const logout = async () => {
    try {
      await AsyncStorage.removeItem(AUTH_KEY);
      // Set back to guest
      const guestUser = {
        uid: 'guest_' + Date.now(),
        email: 'guest@dealhunt.app',
        displayName: 'Guest User',
        isGuest: true
      };
      setUser(guestUser);
      return true;
    } catch (error) {
      console.error('Logout error:', error);
      throw new Error('Logout failed');
    }
  };

  return {
    user,
    loading,
    login,
    register,
    logout,
    isGuest: user?.isGuest ?? true
  };
}