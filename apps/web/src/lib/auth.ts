import Cookies from 'js-cookie';
import { api } from './api';
import { Role, User } from '@/types';

export const TOKEN_KEY = 'hms_token';
export const ROLE_KEY = 'hms_role';
export const USER_KEY = 'hms_user';

export function getRoleDashboard(role: Role | string | null | undefined): string {
  switch (role?.toUpperCase()) {
    case 'ADMIN':
      return '/admin';
    case 'RECEPTION':
      return '/reception';
    case 'DOCTOR':
      return '/doctor';
    case 'LAB':
      return '/lab';
    case 'PHARMACY':
      return '/pharmacy';
    default:
      return '/login';
  }
}

export function getStoredToken(): string | null {
  const cookieToken = Cookies.get(TOKEN_KEY);
  if (cookieToken) return cookieToken;
  if (typeof window !== 'undefined') {
    return localStorage.getItem(TOKEN_KEY);
  }
  return null;
}

export function getStoredRole(): Role | null {
  const cookieRole = Cookies.get(ROLE_KEY) as Role | undefined;
  if (cookieRole) return cookieRole;
  if (typeof window !== 'undefined') {
    return (localStorage.getItem(ROLE_KEY) as Role) || null;
  }
  return null;
}

export function getStoredUser(): User | null {
  if (typeof window === 'undefined') return null;
  const userJson = localStorage.getItem(USER_KEY);
  if (!userJson) return null;
  try {
    return JSON.parse(userJson) as User;
  } catch {
    return null;
  }
}

export function saveAuthSession(accessToken: string, user: User) {
  // Store in cookies for middleware access (expires in 1 day for session cookie)
  Cookies.set(TOKEN_KEY, accessToken, { expires: 1, sameSite: 'lax', path: '/' });
  Cookies.set(ROLE_KEY, user.role, { expires: 1, sameSite: 'lax', path: '/' });

  // Store in localStorage for client persistence
  if (typeof window !== 'undefined') {
    localStorage.setItem(TOKEN_KEY, accessToken);
    localStorage.setItem(ROLE_KEY, user.role);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
}

export function clearAuthSession() {
  Cookies.remove(TOKEN_KEY, { path: '/' });
  Cookies.remove(ROLE_KEY, { path: '/' });
  if (typeof window !== 'undefined') {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(USER_KEY);
  }
}

export async function login(credentials: { username: string; password: string }): Promise<{
  accessToken: string;
  user: User;
  redirectUrl: string;
}> {
  const { data } = await api.post('/auth/login', credentials);
  const token = data.accessToken || data.token;
  const user: User = data.user || {
    id: data.id || '1',
    username: credentials.username,
    fullName: data.fullName || credentials.username,
    role: data.role || 'RECEPTION',
    isActive: true,
  };

  saveAuthSession(token, user);
  const redirectUrl = getRoleDashboard(user.role);
  return { accessToken: token, user, redirectUrl };
}

export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout', {});
  } catch {
    // Ignore server error on logout
  } finally {
    clearAuthSession();
    if (typeof window !== 'undefined') {
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
      window.location.href = `${basePath}/login`;
    }
  }
}

export async function getCurrentUser(): Promise<User | null> {
  try {
    const { data } = await api.get('/auth/me');
    const user = data.user || data;
    if (user && typeof window !== 'undefined') {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      if (user.role) {
        Cookies.set(ROLE_KEY, user.role, { expires: 1, sameSite: 'lax', path: '/' });
        localStorage.setItem(ROLE_KEY, user.role);
      }
    }
    return user;
  } catch {
    return null;
  }
}
