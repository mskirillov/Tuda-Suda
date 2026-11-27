import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { ApiError } from '@tuda-suda/contracts';
import type { Response } from 'express';

@Catch()
export class HttpErrorFilter implements ExceptionFilter<unknown> {
  private readonly logger = new Logger(HttpErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const body = this.toApiError(exception);

    if (response.headersSent) {
      response.end();
      return;
    }

    response.status(body.statusCode).json(body);
  }

  private toApiError(exception: unknown): ApiError {
    if (exception instanceof HttpException) {
      return {
        statusCode: exception.getStatus(),
        message: this.getHttpMessage(exception),
      };
    }

    this.logger.error(exception);
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Внутренняя ошибка сервера',
    };
  }

  private getHttpMessage(exception: HttpException): string {
    const body = exception.getResponse();

    if (typeof body === 'string') {
      return body;
    }

    const message = 'message' in body ? body.message : undefined;
    if (typeof message === 'string') {
      return message;
    }

    if (
      Array.isArray(message) &&
      message.length > 0 &&
      message.every((item) => typeof item === 'string')
    ) {
      return message.join('; ');
    }

    return exception.message;
  }
}
