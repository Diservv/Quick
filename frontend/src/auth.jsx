import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import api, { authStorageKey } from './api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem(authStorageKey));
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('waai.auth.user') || 'null');
    } catch {
      return null;
    }
  });
  const [activeSectionId, setActiveSectionId] = useState(() => localStorage.getItem('waai.auth.section') || '');

  useEffect(() => {
    const onExpired = () => {
      setToken(null);
      setUser(null);
      setActiveSectionId('');
      localStorage.removeItem('waai.auth.user');
      localStorage.removeItem('waai.auth.section');
    };
    window.addEventListener('waai:auth-expired', onExpired);
    return () => window.removeEventListener('waai:auth-expired', onExpired);
  }, []);

  useEffect(() => {
    if (!token) return;
    api.get('/auth/me').then((res) => {
      const currentUser = res.data.user;
      setUser(currentUser);
      localStorage.setItem('waai.auth.user', JSON.stringify(currentUser));
      const selectedSection = currentUser.sections?.some((section) => section.id === activeSectionId)
        ? activeSectionId
        : currentUser.sections?.[0]?.id || '';
      setActiveSectionId(selectedSection);
      if (selectedSection) localStorage.setItem('waai.auth.section', selectedSection);
      else localStorage.removeItem('waai.auth.section');
    }).catch(() => {});
  }, [token]);

  const login = async (username, password) => {
    const res = await api.post('/auth/login', { username, password });
    localStorage.setItem(authStorageKey, res.data.token);
    localStorage.setItem('waai.auth.user', JSON.stringify(res.data.user));
    const firstSection = res.data.user.sections?.[0]?.id || '';
    if (firstSection) localStorage.setItem('waai.auth.section', firstSection);
    setToken(res.data.token);
    setUser(res.data.user);
    setActiveSectionId(firstSection);
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem(authStorageKey);
    localStorage.removeItem('waai.auth.user');
    localStorage.removeItem('waai.auth.section');
    setToken(null);
    setUser(null);
    setActiveSectionId('');
  };

  const selectSection = (sectionId) => {
    if (!user?.sections?.some((section) => section.id === sectionId)) return;
    localStorage.setItem('waai.auth.section', sectionId);
    setActiveSectionId(sectionId);
  };

  const refreshUser = async () => {
    const res = await api.get('/auth/me');
    setUser(res.data.user);
    localStorage.setItem('waai.auth.user', JSON.stringify(res.data.user));
    return res.data.user;
  };

  const value = useMemo(() => ({
    token, user, activeSectionId, selectSection, refreshUser,
    isAuthenticated: Boolean(token), login, logout
  }), [token, user, activeSectionId]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);

export const RequireAuth = ({ children }) => {
  const auth = useAuth();
  const location = useLocation();
  if (!auth?.isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
};

export const RequireRole = ({ roles, children }) => {
  const auth = useAuth();
  if (!roles.includes(auth?.user?.role)) return <Navigate to="/" replace />;
  return children;
};
