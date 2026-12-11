import { NextFunction, Request, Response } from 'express';
import { ZodType } from 'zod';
import { AppError } from '../lib/errors';

// Validates req.body against a Zod schema and replaces it with the cleaned data
export const validate = (schema: ZodType) => (req: Request, _res: Response, next: NextFunction) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    throw new AppError(400, 'Validation failed', details);
  }
  req.body = result.data;
  next();
};