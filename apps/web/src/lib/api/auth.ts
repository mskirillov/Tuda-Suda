import {
  AuthResponseSchema,
  UserSchema,
  type AuthResponse,
  type LoginBody,
  type RegisterBody,
} from '@tuda-suda/contracts';
import { USE_MOCKS } from '@/lib/config';
import { request } from './client';

function demoSession(email: string, name: string): AuthResponse {
  return { token: 'demo-token', user: { id: 'demo-user', email, name } };
}

export async function register(body: RegisterBody): Promise<AuthResponse> {
  if (USE_MOCKS) return demoSession(body.email, body.name);
  return request('/auth/register', AuthResponseSchema, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function login(body: LoginBody): Promise<AuthResponse> {
  if (USE_MOCKS) return demoSession(body.email, 'Демо-пользователь');
  return request('/auth/login', AuthResponseSchema, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function getCurrentUser() {
  return request('/auth/me', UserSchema);
}
