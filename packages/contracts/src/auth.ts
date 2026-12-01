import { z } from 'zod';

const maxPasswordBytes = (password: string) =>
  new TextEncoder().encode(password).length <= 72;

export const RegisterSchema = z.object({
  email: z.string().trim().toLowerCase().email('Неверная почта'),
  password: z
    .string()
    .min(8, 'Минимум 8 символов')
    .max(72, 'Максимум 72 символа')
    .refine(maxPasswordBytes, 'Пароль должен занимать не больше 72 байт'),
  name: z.string().trim().min(1, 'Введите имя').max(50),
});
export type RegisterBody = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Неверная почта'),
  password: z
    .string()
    .min(1, 'Введите пароль')
    .max(72, 'Максимум 72 символа')
    .refine(maxPasswordBytes, 'Пароль должен занимать не больше 72 байт'),
});
export type LoginBody = z.infer<typeof LoginSchema>;

export const UserSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
});
export type User = z.infer<typeof UserSchema>;

export const AuthResponseSchema = z.object({
  token: z.string(),
  user: UserSchema,
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;
