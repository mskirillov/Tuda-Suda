import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { z } from 'zod';

export interface AuthedRequest extends Request {
  user?: { id: string };
}

export function readBearer(request: Request): string | null {
  const [scheme, token, extra] =
    request.headers.authorization?.trim().split(/\s+/) ?? [];
  return scheme?.toLowerCase() === 'bearer' && token && !extra ? token : null;
}

const ClaimsSchema = z.object({
  sub: z.string().min(1),
  exp: z.number().int().positive(),
});

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token = readBearer(request);
    if (!token) throw new UnauthorizedException('Нужно войти');

    try {
      const claims = ClaimsSchema.parse(await this.jwt.verifyAsync(token));
      request.user = { id: claims.sub };
      return true;
    } catch {
      throw new UnauthorizedException('Токен недействителен или истёк');
    }
  }
}
