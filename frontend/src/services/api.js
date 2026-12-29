import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { signOut } from 'firebase/auth';
import { auth } from '../config/firebase';

// Configure base URL: prefer EXPO env, fallback to dev/prod defaults
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL
  ? (process.env.EXPO_PUBLIC_API_URL.endsWith('/api')
    ? process.env.EXPO_PUBLIC_API_URL
    : `${process.env.EXPO_PUBLIC_API_URL}/api`)
  : (__DEV__ ? 'http://localhost:3000/api' : 'https://your-production-url.com/api');

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Send the signed-in user's Firebase ID token with each API request
const attachIdToken = async (config) => {
  try {
    await auth.authStateReady();
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (error) {
    console.error('Error getting ID token:', error);
  }
  return config;
};

api.interceptors.request.use(attachIdToken);

// Some screens call axios directly. Only our own API gets the token.
axios.interceptors.request.use((config) => {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  return apiUrl && config.url?.startsWith(apiUrl) ? attachIdToken(config) : config;
});

// Response interceptor - Handle errors globally
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Only clear auth data if it's an actual auth endpoint or token verification failure
      // Don't clear for other endpoints that might return 401 for different reasons
      const isAuthEndpoint = error.config?.url?.includes('/auth/');
      const isTokenExpired = error.response?.data?.message?.toLowerCase().includes('token');

      if (isAuthEndpoint || isTokenExpired) {
        await AsyncStorage.removeItem('userToken');
        await AsyncStorage.removeItem('userData');
      }
    }
    return Promise.reject(error);
  }
);

// Auth API calls
export const authAPI = {
  signup: async (userData) => {
    try {
      const response = await api.post('/auth/signup', userData);
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: 'Network error' };
    }
  },

  login: async (credentials) => {
    try {
      const response = await api.post('/auth/login', credentials);
      if (response.data.success) {
        // Save token and user data
        await AsyncStorage.setItem('userToken', response.data.data.token);
        await AsyncStorage.setItem('userData', JSON.stringify(response.data.data.user));
      }
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: 'Network error' };
    }
  },

  verifyToken: async () => {
    try {
      const response = await api.get('/auth/verify');
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: 'Network error' };
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      // Ignore network errors on logout
    }
    await signOut(auth).catch((error) => console.error('Sign out failed:', error));
    // Fully clear AsyncStorage for guest mode
    await AsyncStorage.clear();
  }
};

// Complaint API calls
export const complaintAPI = {
  checkDuplicate: async (latitude, longitude, categoryId) => {
    try {
      const response = await api.post('/complaints/check-duplicate', {
        latitude,
        longitude,
        categoryId,
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: 'Network error' };
    }
  },

  getCategories: async () => {
    try {
      // console.log('Sending categories request to:', api.defaults.baseURL + '/complaints/categories');
      const response = await api.get('/complaints/categories');
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: 'Network error' };
    }
  }
};

export default api;