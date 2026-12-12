import { NextFunction, Request, Response } from 'express';
import { ZodType } from 'zod';

// Validates req.body and replaces it with the cleaned data.
// A failure throws a ZodError, which the central error handler turns into a 400.
export const validate = (schema: ZodType) => (req: Request, _res: Response, next: NextFunction) => {
  req.body = schema.parse(req.body);
  next();
};