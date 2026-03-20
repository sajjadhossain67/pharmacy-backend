import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errors: any[] = [];

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'object') {
        const res = exceptionResponse as any;
        message = res.message || exception.message;

        if (Array.isArray(res.message)) {
          errors = res.message.map((msg: string) => {
            const parts = msg.split(' ');
            const field = parts[0];
            return { field, message: msg };
          });
          message = 'Validation failed';
        }
      } else {
        message = exceptionResponse as string;
      }
    } else if (exception instanceof QueryFailedError) {
      const err = exception as any;
      if (err.code === '23505') {
        statusCode = HttpStatus.CONFLICT;
        message = 'Duplicate entry: a record with this value already exists';
        const detail = err.detail || '';
        const match = detail.match(/\(([^)]+)\)/);
        if (match) {
          errors = [{ field: match[1], message: `${match[1]} already exists` }];
        }
      } else {
        statusCode = HttpStatus.BAD_REQUEST;
        message = 'Database error';
      }
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    this.logger.error(
      `${request.method} ${request.url} - ${statusCode}: ${message}`,
      exception instanceof Error ? exception.stack : '',
    );

    response.status(statusCode).json({
      success: false,
      statusCode,
      message,
      ...(errors.length > 0 && { errors }),
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
