import crypto from "crypto";
import argon2 from "argon2";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import type { RoleLevel } from "@/lib/roles";
import { resolveThemeConfig, type UserThemeConfig } from "@/lib/theme";

export const SESSION_COOKIE_NAME = "fv_session";
export const DISCORD_STATE_COOKIE = "fv_discord_state";
export const DISCORD_VERIFIER_COOKIE = "fv_discord_verifier";
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const MASTER_DISCORD_ID = "415123690426990602";

export function isMasterDiscordId(discordId?: string | null): boolean {
  return discordId === MASTER_DISCORD_ID;
}

export interface SafeUser {
  id: string;
  username: string;
  display_name: string;
  discord_id: string | null;
  avatar_url: string | null;
  background_url: string | null;
  theme_config: UserThemeConfig | null;
  role_level: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export const SAFE_USER_SELECT = {
  id: true,
  username: true,
  display_name: true,
  discord_id: true,
  avatar_url: true,
  background_url: true,
  theme_config: true,
  role_level: true,
  is_active: true,
  created_at: true,
  updated_at: true,
} as const;

export function toSafeUser(user: {
  id: string;
  username: string;
  display_name: string;
  discord_id?: string | null;
  avatar_url: string | null;
  background_url?: string | null;
  theme_config?: unknown;
  role_level: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}): SafeUser {
  const isMaster = isMasterDiscordId(user.discord_id);
  return {
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    discord_id: user.discord_id ?? null,
    avatar_url: user.avatar_url ?? "/default-avatar.svg",
    background_url: user.background_url ?? "preset:cold-midnight",
    theme_config: user.theme_config ? resolveThemeConfig(user.theme_config) : null,
    role_level: isMaster ? 3 : user.role_level,
    is_active: isMaster ? true : user.is_active,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

export class AuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });
}

export async function verifyPassword(
  hash: string,
  password: string
): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export function getSessionCookieOptions(expiresAt: Date) {
  const isProd = process.env.NODE_ENV === "production";
  const secure = isProd && process.env.COOKIE_SECURE !== "false";
  return {
    httpOnly: true,
    secure,
    sameSite: "strict" as const,
    path: "/",
    expires: expiresAt,
  };
}

export function getPublicOrigin(req: {
  headers: Headers;
  nextUrl: { origin: string };
}): string {
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;

  const forwardedHost = req.headers.get("x-forwarded-host");
  const forwardedProto = req.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  return req.nextUrl.origin;
}

export async function getSessionFromToken(rawToken: string | undefined) {
  if (!rawToken || rawToken.length < 32) {
    return null;
  }

  const tokenHash = hashToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { token_hash: tokenHash },
    include: {
      user: {
        select: SAFE_USER_SELECT,
      },
    },
  });

  if (!session) {
    return null;
  }

  if (session.expires_at <= new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (!session.user.is_active && !isMasterDiscordId(session.user.discord_id)) {
    return null;
  }

  return {
    sessionId: session.id,
    user: toSafeUser(session.user),
  };
}

export async function requireAuth(): Promise<{
  sessionId: string;
  user: SafeUser;
}> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!rawToken) {
    throw new AuthError(401, "Nicht authentifiziert");
  }

  const session = await getSessionFromToken(rawToken);
  if (!session) {
    throw new AuthError(401, "Sitzung ungültig oder abgelaufen");
  }

  return session;
}

export async function requireRole(minLevel: RoleLevel): Promise<{
  sessionId: string;
  user: SafeUser;
}> {
  const auth = await requireAuth();
  if (auth.user.role_level < minLevel) {
    throw new AuthError(403, "Unzureichende Berechtigungen");
  }
  return auth;
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0]?.message ?? "Ungültige Eingabedaten";
    return NextResponse.json(
      { error: firstIssue, issues: err.issues },
      { status: 400 }
    );
  }
  console.error("API Error:", err);
  return NextResponse.json(
    { error: "Interner Serverfehler" },
    { status: 500 }
  );
}
