import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = '@roomily_token';
const USER_KEY = '@roomily_user';
const API_URL_KEY = '@roomily_api_url';

export const storage = {
  setToken: async (token) => {
    try {
      await AsyncStorage.setItem(TOKEN_KEY, token);
    } catch (e) {
      console.error('Error saving token:', e);
    }
  },
  getToken: async () => {
    try {
      return await AsyncStorage.getItem(TOKEN_KEY);
    } catch (e) {
      console.error('Error getting token:', e);
      return null;
    }
  },
  removeToken: async () => {
    try {
      await AsyncStorage.removeItem(TOKEN_KEY);
    } catch (e) {
      console.error('Error removing token:', e);
    }
  },

  setUser: async (user) => {
    try {
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch (e) {
      console.error('Error saving user:', e);
    }
  },
  getUser: async () => {
    try {
      const data = await AsyncStorage.getItem(USER_KEY);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.error('Error getting user:', e);
      return null;
    }
  },
  removeUser: async () => {
    try {
      await AsyncStorage.removeItem(USER_KEY);
    } catch (e) {
      console.error('Error removing user:', e);
    }
  },

  setApiUrl: async (url) => {
    try {
      await AsyncStorage.setItem(API_URL_KEY, url);
    } catch (e) {
      console.error('Error saving API URL:', e);
    }
  },
  getApiUrl: async () => {
    try {
      return await AsyncStorage.getItem(API_URL_KEY);
    } catch (e) {
      return null;
    }
  },
  removeApiUrl: async () => {
    try {
      await AsyncStorage.removeItem(API_URL_KEY);
    } catch (e) {
      console.error('Error removing API URL:', e);
    }
  },

  clearAll: async () => {
    try {
      await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    } catch (e) {
      console.error('Error clearing storage:', e);
    }
  },
};

export default storage;
