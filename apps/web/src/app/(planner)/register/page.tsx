import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth/AuthForm';

export const metadata: Metadata = { title: 'Регистрация — Туда-Сюда' };

export default function RegisterPage() {
  return <AuthForm mode="register" />;
}
