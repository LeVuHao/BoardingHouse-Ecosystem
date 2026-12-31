import React, { createContext, useState, useEffect, useContext } from 'react';
import storage from '../utils/storage';
import { authApi } from '../api';
import { initApiUrlFromStorage, setUnauthorizedHandler } from '../api/client';

const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadSession = async () => {
      try {
        await initApiUrlFromStorage();
        const savedToken = await storage.getToken();
        const savedUser = await storage.getUser();
        if (savedToken && savedUser) {
          setToken(savedToken);
          setUser(savedUser);
        }
      } catch (e) {
        console.error('Lỗi khôi phục phiên đăng nhập:', e);
      } finally {
        setLoading(false);
      }
    };
    loadSession();
    setUnauthorizedHandler(() => {
      setToken(null);
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    const data = res.data || res;
    const authToken = data.token || data.accessToken;
    const authUser = data.user || data;

    if (authToken) {
      await storage.setToken(authToken);
      await storage.setUser(authUser);
      setToken(authToken);
      setUser(authUser);
    }
    return data;
  };

  const register = async (userData) => {
    return await authApi.register(userData);
  };

  const logout = async () => {
    await storage.clearAll();
    setToken(null);
    setUser(null);
  };

  const updateUserProfile = async (updatedData) => {
    const nextUser = { ...(user || {}), ...updatedData };
    setUser(nextUser);
    await storage.setUser(nextUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        loading,
        login,
        register,
        logout,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

export default AuthContext;
