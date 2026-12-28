import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthUser } from '../types/auth';
import {
  fetchCurrentUser,
  loginPatient,
  logoutPatient,
  registerPatient,
} from '../services/authClient';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  firebaseAuthConfigured: boolean;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    city?: string;
    role?: 'patient' | 'doctor' | 'hospital_admin';
    organizationName?: string;
    specialization?: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [firebaseAuthConfigured, setFirebaseAuthConfigured] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetchCurrentUser();
      setUser(res.user);
      setFirebaseAuthConfigured(res.firebaseAuthConfigured);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const loggedIn = await loginPatient({ email, password });
    setUser(loggedIn);
    return loggedIn;
  };

  const register = async (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    city?: string;
    role?: 'patient' | 'doctor' | 'hospital_admin';
    organizationName?: string;
    specialization?: string;
  }) => {
    const created = await registerPatient(payload);
    setUser(created);
    return created;
  };

  const logout = async () => {
    await logoutPatient();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        firebaseAuthConfigured,
        refreshUser,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
