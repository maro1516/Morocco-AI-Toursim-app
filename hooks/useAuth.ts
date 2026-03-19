import { useState, useEffect } from 'react';
import { storageService } from '../services/storageService';
import { User } from '../types';

export const useAuth = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeRole, setActiveRole] = useState<User['role']>('user');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem('sojourn_user');
    const token = localStorage.getItem('sojourn_token');

    if (savedUser && token) {
      const user = JSON.parse(savedUser);
      setCurrentUser(user);
      setActiveRole(user.role);
      storageService.setCurrentUser(user);
    }
    setIsLoading(false);
  }, []);

  const login = async (user: User, token: string) => {
    localStorage.setItem('sojourn_user', JSON.stringify(user));
    localStorage.setItem('sojourn_token', token);
    setCurrentUser(user);
    setActiveRole(user.role);
    storageService.setCurrentUser(user);
  };

  const logout = async () => {
    localStorage.removeItem('sojourn_user');
    localStorage.removeItem('sojourn_token');
    setCurrentUser(null);
    setActiveRole('user');
    storageService.setCurrentUser(null);
  };

  return { currentUser, activeRole, setActiveRole, isLoading, login, logout };
};

