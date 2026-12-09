import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  generateSessionToken,
  getSessionCookieOptions,
  handleApiError,
  hashToken,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  toSafeUser,
  verifyPassword,
} from "@/lib/auth";
import {
  checkLoginRateLimit,
  clearLoginFailures,
  recordLoginFailure,
} from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") ?? "127.0.0.1";
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkLoginRateLimit(ip);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Zu viele fehlgeschlagene Anmeldeversuche. Bitte warte ${Math.ceil(limit.retryAfterSeconds / 60)} Minute(n).`,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(limit.retryAfterSeconds),
          },
        }
      );
    }

    const body = await req.json();
    const { username, password } = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { username },
    });

    if (!user) {
      recordLoginFailure(ip);
      return NextResponse.json(
        { error: "Benutzername oder Passwort ist ungültig." },
        { status: 401 }
      );
    }

    const passwordValid = await verifyPassword(user.password_hash, password);
    if (!passwordValid) {
      recordLoginFailure(ip);
      await createAuditLog({
        actorId: user.id,
        action: "LOGIN_FAILED",
        targetUserId: user.id,
        details: { reason: "invalid_password", ip },
      });
      return NextResponse.json(
        { error: "Benutzername oder Passwort ist ungültig." },
        { status: 401 }
      );
    }

    if (!user.is_active) {
      recordLoginFailure(ip);
      await createAuditLog({
        actorId: user.id,
        action: "LOGIN_FAILED",
        targetUserId: user.id,
        details: { reason: "account_deactivated", ip },
      });
      return NextResponse.json(
        { error: "Dein Account wurde deaktiviert." },
        { status: 403 }
      );
    }

    clearLoginFailures(ip);

    const rawToken = generateSessionToken();
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const userAgent = (req.headers.get("user-agent") ?? "").slice(0, 512);

    await prisma.session.create({
      data: {
        user_id: user.id,
        token_hash: tokenHash,
        user_agent: userAgent || null,
        expires_at: expiresAt,
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "LOGIN_SUCCESS",
      targetUserId: user.id,
      details: { ip },
    });

    const response = NextResponse.json({
      user: toSafeUser(user),
    });

    response.cookies.set(
      SESSION_COOKIE_NAME,
      rawToken,
      getSessionCookieOptions(expiresAt)
    );

    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
