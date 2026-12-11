import { PrismaClient } from '@prisma/client';

// Single shared database client
export const prisma = new PrismaClient();