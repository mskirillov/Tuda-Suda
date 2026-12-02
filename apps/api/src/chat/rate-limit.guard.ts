import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Response } from 'express';
import type { AuthedRequest } from '../auth/jwt.guard';

const WINDOW_MS = 60_000;
const MAX_MESSAGES = 10;

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly hits = new Map<string, number[]>();
  private nextCleanup = 0;

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const request = http.getRequest<AuthedRequest>();
    const key = request.user
      ? `user:${request.user.id}`
      : `ip:${request.ip ?? request.socket.remoteAddress ?? 'unknown'}`;
    const now = Date.now();
    const cutoff = now - WINDOW_MS;

    if (now >= this.nextCleanup) {
      for (const [client, timestamps] of this.hits) {
        if (timestamps[timestamps.length - 1] <= cutoff) {
          this.hits.delete(client);
        }
      }
      this.nextCleanup = now + WINDOW_MS;
    }

    const recent = (this.hits.get(key) ?? []).filter((time) => time > cutoff);
    if (recent.length >= MAX_MESSAGES) {
      const seconds = Math.ceil((recent[0] + WINDOW_MS - now) / 1000);
      http.getResponse<Response>().setHeader('Retry-After', String(seconds));
      throw new HttpException(
        'Слишком много сообщений. Подождите минуту.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }
}
