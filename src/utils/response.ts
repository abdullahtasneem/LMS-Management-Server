import type { Response } from 'express';

export class ApiResponse {
  static success(
    res: Response,
    data: unknown = {},
    message = 'Operation successful',
    statusCode = 200
  ) {
    return res.status(statusCode).json({
      success: true,
      message,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  static error(
    res: Response,
    message = 'An error occurred',
    statusCode = 500,
    errors: unknown = null
  ) {
    return res.status(statusCode).json({
      success: false,
      message,
      errors,
      timestamp: new Date().toISOString(),
    });
  }

  static notFound(res: Response, message = 'Resource not found') {
    return this.error(res, message, 404);
  }

  static unauthorized(res: Response, message = 'Unauthorized access') {
    return this.error(res, message, 401);
  }

  static forbidden(res: Response, message = 'Forbidden access') {
    return this.error(res, message, 403);
  }

  static badRequest(res: Response, message = 'Bad request', errors: unknown = null) {
    return this.error(res, message, 400, errors);
  }
}

export default ApiResponse;
