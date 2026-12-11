import { Request, Response } from 'express';
import * as authService from './auth.service';

// Controllers only translate HTTP <-> service calls; the rules live in the service

export async function register(req: Request, res: Response) {
  const result = await authService.register(req.body);
  res.status(201).json(result);
}

export async function login(req: Request, res: Response) {
  const result = await authService.login(req.body);
  res.json(result);
}

export async function me(req: Request, res: Response) {
  const user = await authService.getProfile(req.user!.id);
  res.json({ user });
}