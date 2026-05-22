import { apiClient, setToken } from './client';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name: string; role: string };
}

export async function login(email: string, password: string): Promise<AuthTokens> {
  const { data } = await apiClient.post<AuthTokens>('/auth/login', { email, password });
  setToken(data.accessToken);
  return data;
}

export async function register(input: {
  email: string;
  password: string;
  name: string;
  role?: 'student' | 'doctor';
}): Promise<AuthTokens> {
  const { data } = await apiClient.post<AuthTokens>('/auth/register', input);
  setToken(data.accessToken);
  return data;
}

export function logout(): void {
  setToken(null);
}
