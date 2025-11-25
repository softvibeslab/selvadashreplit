import type { Request, Response, NextFunction } from "express";
import { storage } from "../storage";
import type { SessionUser } from "@shared/schema";

declare module "express" {
  interface Request {
    sessionUser?: SessionUser;
  }
}

// Mock session storage (in production, use express-session with postgres store)
const sessions = new Map<string, SessionUser>();

export function generateSessionId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

export function createSession(user: SessionUser): string {
  const sessionId = generateSessionId();
  sessions.set(sessionId, user);
  return sessionId;
}

export function getSession(sessionId: string): SessionUser | undefined {
  return sessions.get(sessionId);
}

export function destroySession(sessionId: string): void {
  sessions.delete(sessionId);
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const cookie = req.headers.cookie || "";
  const sessionMatch = cookie.match(/sessionId=([^;]+)/);
  const sessionId = sessionMatch ? sessionMatch[1] : null;

  if (sessionId) {
    const user = getSession(sessionId);
    if (user) {
      req.sessionUser = user;
      console.log(`[Auth] Session found for ${user.email}`);
    } else {
      console.warn(`[Auth] Session ID provided but not found: ${sessionId.substring(0, 10)}...`);
    }
  } else {
    console.warn(`[Auth] No session ID in cookie. Cookie: ${cookie.substring(0, 50)}...`);
  }

  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.sessionUser) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.sessionUser || req.sessionUser.role !== "admin") {
    return res.status(403).json({ error: "Forbidden" });
  }
  next();
}
