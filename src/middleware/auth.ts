import { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { DecodedIdToken } from 'firebase-admin/auth';
import { db } from '../db/index.ts';
import { users, lifestyleProfiles } from '../db/schema.ts';
import { eq } from 'drizzle-orm';
import { computeLifestyleDNA } from '../lib/compatibility.ts';

const OWNER_ADMIN_EMAIL = 'devendraroyals571@gmail.com';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: typeof users.$inferSelect;
}

export async function upsertAuthenticatedUser(decoded: DecodedIdToken) {
  const email = decoded.email || `${decoded.uid}@smartroom.app`;
  const isOwnerAdmin = email.toLowerCase() === OWNER_ADMIN_EMAIL;
  const fullName = decoded.name || email.split('@')[0] || 'SmartRoom Member';

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.uid, decoded.uid))
    .limit(1);

  if (existing.length > 0) {
    if (isOwnerAdmin && existing[0].role !== 'admin') {
      const updated = await db
        .update(users)
        .set({ role: 'admin', isVerified: true })
        .where(eq(users.id, existing[0].id))
        .returning();
      return updated[0];
    }
    return existing[0];
  }

  const inserted = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email,
      fullName,
      role: isOwnerAdmin ? 'admin' : 'user',
      city: 'Bengaluru',
      preferredLocality: 'Indiranagar',
      latitude: 12.9784,
      longitude: 77.6408,
      occupation: 'Software Engineer',
      workType: 'Working Professional',
      avatarUrl: decoded.picture || null,
      isVerified: isOwnerAdmin,
      isActive: true,
      profileCompleted: false,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email },
    })
    .returning();

  const createdUser = inserted[0];
  const defaultDna = computeLifestyleDNA({});
  await db
    .insert(lifestyleProfiles)
    .values({
      userId: createdUser.id,
      ...defaultDna,
    })
    .onConflictDoNothing();

  return createdUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    req.dbUser = await upsertAuthenticatedUser(decodedToken);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split('Bearer ')[1];
    try {
      const decodedToken = await adminAuth.verifyIdToken(token);
      req.user = decodedToken;
      req.dbUser = await upsertAuthenticatedUser(decodedToken);
    } catch {
      // Ignore invalid optional token and continue in preview context
    }
  }
  next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (
    req.dbUser.role !== 'admin' &&
    req.dbUser.email.toLowerCase() !== OWNER_ADMIN_EMAIL
  ) {
    return res.status(403).json({ error: 'Administrator privileges required' });
  }
  next();
};
