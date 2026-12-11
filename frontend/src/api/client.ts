/**
 * HTTP Client con fetch - Interceptor de refresh token automático
 * @module api/client
 */

import type { ApiError, RefreshResponse, User } from '../types';

const API_URL = import.meta.env.VITE_API_URL;

/**
 * Estado global del token de acceso (en memoria, no localStorage)
 */
let accessToken: string | null = null;

/**
 * Cola de requests pendientes mientras se refresca el token
 */
let isRefreshing = false;

let refreshSubscribers: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

export const setAccessToken = (token: string): void => {
  accessToken = token;
};

export const clearAccessToken = (): void => {
  accessToken = null;
};

export const getAccessToken = (): string | null => accessToken;

const onTokenRefreshed = (newToken: string): void => {
  refreshSubscribers.forEach(({ resolve }) => resolve(newToken));
  refreshSubscribers = [];
};

const onRefreshFailed = (error: unknown): void => {
  refreshSubscribers.forEach(({ reject }) => reject(error));
  refreshSubscribers = [];
};

const addRefreshSubscriber = (
  resolve: (token: string) => void,
  reject: (error: unknown) => void
): void => {
  refreshSubscribers.push({ resolve, reject });
};

/**
 * Realiza el refresh token llamando a POST /auth/refresh
 * 🆕 Devuelve el token string y el usuario por separado
 */
export const refreshAccessToken = async (): Promise<{ token: string; user: User }> => {
  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({
      success: false,
      message: 'Error desconocido',
    }));

    throw {
      success: false,
      message: error.message || 'Refresh token inválido o expirado',
    } as ApiError;
  }

  const data: RefreshResponse = await response.json();

  setAccessToken(data.token);

  const encodedPayload = data.token.split('.')[1];

  if (!encodedPayload) {
    throw {
      success: false,
      message: 'Respuesta de autenticación inválida',
    } as ApiError;
  }

  const payload = JSON.parse(atob(encodedPayload)) as {
    id: string;
    name: string;
    email: string;
    role: User['role'];
  };

  const user: User = {
    id: payload.id,
    name: payload.name,
    email: payload.email,
    role: payload.role,
  };

  return { token: data.token, user };
};

/**
 * HTTP Client principal
 */
export async function httpClient<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_URL}${endpoint}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const config: RequestInit = {
    ...options,
    headers,
    credentials: 'include',
  };

  try {
    let response = await fetch(url, config);

    // Si da 401, intentar refresh y reintentar
        if (response.status === 401 && accessToken) {
      if (!isRefreshing) {
        isRefreshing = true;

        refreshAccessToken()
          .then(({ token: newToken }) => {
            onTokenRefreshed(newToken);
          })
          .catch((refreshError: unknown) => {
            clearAccessToken();
            onRefreshFailed(refreshError);
          })
          .finally(() => {
            isRefreshing = false;
          });
      }

      const newToken = await new Promise<string>((resolve, reject) => {
        addRefreshSubscriber(resolve, reject);
      });

      headers['Authorization'] = `Bearer ${newToken}`;

      response = await fetch(url, {
        ...config,
        headers,
      });
    }

    const data = await response.json();

    if (!response.ok) {
      throw data as ApiError;
    }

    return data as T;

  } catch (error) {
    if ((error as ApiError).success === false) {
      throw error;
    }

    throw {
      success: false,
      message: error instanceof Error ? error.message : 'Error de conexión',
    } as ApiError;
  }
}