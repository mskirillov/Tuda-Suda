'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LoginSchema, RegisterSchema } from '@tuda-suda/contracts';
import { useState, type FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { login, register } from '@/lib/api/auth';
import { useAuthStore } from '@/stores/authStore';
import styles from './auth.module.css';

type FieldName = 'name' | 'email' | 'password';
type FieldErrors = Partial<Record<FieldName, string[]>>;

interface AuthFieldProps {
  name: FieldName;
  label: string;
  type: 'text' | 'email' | 'password';
  autoComplete: string;
  error?: string;
}

function AuthField({ name, label, type, autoComplete, error }: AuthFieldProps) {
  const id = `auth-${name}`;
  const errorId = `${id}-error`;

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        className="input"
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        required
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <p className="error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const ready = useAuthStore((state) => state.ready);
  const setSession = useAuthStore((state) => state.setSession);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const isRegister = mode === 'register';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || loading) return;

    const form = event.currentTarget;
    const values = new FormData(form);
    const input = {
      name: values.get('name'),
      email: values.get('email'),
      password: values.get('password'),
    };
    const submission = isRegister
      ? { mode: 'register' as const, parsed: RegisterSchema.safeParse(input) }
      : { mode: 'login' as const, parsed: LoginSchema.safeParse(input) };
    setError(null);
    setFieldErrors({});

    if (!submission.parsed.success) {
      setFieldErrors(submission.parsed.error.flatten().fieldErrors);
      const [fieldName] = submission.parsed.error.issues[0]?.path ?? [];
      if (typeof fieldName === 'string') {
        const field = form.elements.namedItem(fieldName);
        if (field instanceof HTMLInputElement) field.focus();
      }
      return;
    }

    setLoading(true);
    try {
      const session =
        submission.mode === 'register'
          ? await register(submission.parsed.data)
          : await login(submission.parsed.data);
      setSession(session);
      router.replace('/map');
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Не удалось выполнить запрос',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={`${styles.panel} enter`}>
        <div className={styles.formIcon}><Icon name="person" /></div>
        <h1>{isRegister ? 'Создать аккаунт' : 'Войти'}</h1>
        <form
          className={styles.form}
          method="post"
          noValidate
          onSubmit={(event) => void handleSubmit(event)}
        >
          {isRegister && (
            <AuthField
              name="name"
              label="Имя"
              type="text"
              autoComplete="name"
              error={fieldErrors.name?.[0]}
            />
          )}
          <AuthField
            name="email"
            label="Электронная почта"
            type="email"
            autoComplete="email"
            error={fieldErrors.email?.[0]}
          />
          <AuthField
            name="password"
            label="Пароль"
            type="password"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            error={fieldErrors.password?.[0]}
          />

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn" type="submit" disabled={!ready || loading}>
            {loading
              ? 'Подождите…'
              : isRegister
                ? 'Зарегистрироваться'
                : 'Войти'}
          </button>
        </form>
        <p className={styles.alternative}>
          {isRegister ? 'Уже есть аккаунт? ' : 'Ещё нет аккаунта? '}
          <Link href={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Войти' : 'Зарегистрироваться'}
          </Link>
        </p>
      </div>
      <div className={`${styles.authPhoto} enter`} aria-hidden="true" />
    </main>
  );
}
