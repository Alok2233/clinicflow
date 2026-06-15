import React, { createContext, useContext, useState, useEffect } from 'react';
import { getApiUrl, getCloudBaseUrl } from '../services/api';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadUser = async () => {
      if (token) {
        try {
          const res = await fetch(`${getApiUrl()}/auth/me`, {
            headers: { 
              Authorization: `Bearer ${token}`,
              'X-Cloud-URL': getCloudBaseUrl()
            }
          });
          const data = await res.json();
          if (data.success) {
            setUser(data.data.user);
          } else {
            // Token invalid or expired
            localStorage.removeItem('token');
            localStorage.removeItem('cloudToken');
            setToken(null);
            setUser(null);
          }
        } catch (e) {
          console.error('Failed to load user', e);
        }
      }
      setLoading(false);
    };
    loadUser();
  }, [token]);

  const login = async (email, password) => {
    // Call API here
    try {
      const res = await fetch(`${getApiUrl()}/auth/login`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'X-Cloud-URL': getCloudBaseUrl()
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (data.success) {
        localStorage.setItem('token', data.data.token);
        if (data.data.cloudToken) {
          localStorage.setItem('cloudToken', data.data.cloudToken);
        }
        setToken(data.data.token);
        setUser(data.data.user);
        return { success: true };
      }
      return { success: false, message: data.message };
    } catch (e) {
      return { success: false, message: 'Server unreachable' };
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('cloudToken');
    setToken(null);
    setUser(null);
  };

  useEffect(() => {
    const handleAuthError = () => logout();
    window.addEventListener('auth_error', handleAuthError);
    return () => window.removeEventListener('auth_error', handleAuthError);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
