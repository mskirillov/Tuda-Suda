import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/AuthForm';

export const metadata: Metadata = { title: 'Вход — Туда-Сюда' };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
