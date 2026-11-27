import { BadRequestException } from '@nestjs/common';
import type { PipeTransform } from '@nestjs/common';
import type { ZodType, ZodTypeDef } from 'zod';

export class ZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T, ZodTypeDef, unknown>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);

    if (result.success) {
      return result.data;
    }

    const message = result.error.issues
      .map((issue) => {
        const field = issue.path.join('.') || 'данные';
        return `${field}: ${issue.message}`;
      })
      .join('; ');

    throw new BadRequestException(message);
  }
}
