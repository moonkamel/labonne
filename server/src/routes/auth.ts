import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { requireAuth, signToken, type AuthedRequest } from '../middleware/auth';

export const STARTING_COINS = 500;
export const STARTING_FREE_BOOSTERS = 3;

const router = Router();

const publicUser = (u: { id: string; email: string; username: string; coins: number; freeBoosters: number; createdAt: Date }) => ({
  id: u.id,
  email: u.email,
  username: u.username,
  coins: u.coins,
  freeBoosters: u.freeBoosters,
  createdAt: u.createdAt,
});

const registerSchema = z.object({
  email: z.string().email('Email invalide').toLowerCase(),
  password: z.string().min(6, 'Mot de passe : 6 caractères minimum'),
  username: z.string().trim().min(2).max(24),
});

router.post(
  '/register',
  ah(async (req, res) => {
    const body = registerSchema.parse(req.body);
    const exists = await prisma.user.findFirst({ where: { OR: [{ email: body.email }, { username: body.username }] } });
    if (exists) throw new HttpError(409, 'Email ou pseudo déjà utilisé');
    const user = await prisma.user.create({
      data: {
        email: body.email,
        username: body.username,
        passwordHash: await bcrypt.hash(body.password, 10),
        coins: STARTING_COINS,
        freeBoosters: STARTING_FREE_BOOSTERS,
      },
    });
    res.status(201).json({ token: signToken(user.id), user: publicUser(user) });
  }),
);

router.post(
  '/login',
  ah(async (req, res) => {
    const body = z.object({ email: z.string().toLowerCase(), password: z.string() }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (!user || user.isBot || !(await bcrypt.compare(body.password, user.passwordHash))) {
      throw new HttpError(401, 'Identifiants incorrects');
    }
    res.json({ token: signToken(user.id), user: publicUser(user) });
  }),
);

router.get(
  '/me',
  requireAuth,
  ah(async (req: AuthedRequest, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) throw new HttpError(404, 'Utilisateur introuvable');
    res.json({ user: publicUser(user) });
  }),
);

export default router;
