import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import type {
  AuthResponse,
  LoginBody,
  RegisterBody,
  User,
} from '@tuda-suda/contracts';
import { compare, hash } from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';

const HASH_ROUNDS = 12;
// Сравнение с хешем выполняется и для неизвестной почты.
const DUMMY_HASH =
  '$2b$12$djpDjeSMijZGmDlBkNIvR.fMQIkMrJKosjtQ32nUo6jbOxJ5RvlOC';
const PUBLIC_USER = { id: true, email: true, name: true } as const;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register({
    email,
    name,
    password,
  }: RegisterBody): Promise<AuthResponse> {
    const passwordHash = await hash(password, HASH_ROUNDS);
    let user: User;

    try {
      user = await this.prisma.user.create({
        data: { email, name, passwordHash },
        select: PUBLIC_USER,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Эта почта уже зарегистрирована');
      }
      throw error;
    }

    return this.issueSession(user);
  }

  async login({ email, password }: LoginBody): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { ...PUBLIC_USER, passwordHash: true },
    });
    const valid = await compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) {
      throw new UnauthorizedException('Неверная почта или пароль');
    }

    return this.issueSession(user);
  }

  async me(id: string): Promise<User> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: PUBLIC_USER,
    });
    if (!user) throw new UnauthorizedException('Нужно войти');
    return user;
  }

  private async issueSession({ id, email, name }: User): Promise<AuthResponse> {
    return {
      token: await this.jwt.signAsync({ sub: id }),
      user: { id, email, name },
    };
  }
}
