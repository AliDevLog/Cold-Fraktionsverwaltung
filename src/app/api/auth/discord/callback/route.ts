import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  DISCORD_STATE_COOKIE,
  DISCORD_VERIFIER_COOKIE,
  generateSessionToken,
  getPublicOrigin,
  getSessionCookieOptions,
  hashToken,
  isMasterDiscordId,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
} from "@/lib/auth";
import {
  checkLoginRateLimit,
  clearLoginFailures,
  recordLoginFailure,
} from "@/lib/rate-limit";
import { createAuditLog } from "@/lib/audit";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") ?? "127.0.0.1";
}

function redirectWithReason(req: NextRequest, reason: string) {
  const url = new URL("/", getPublicOrigin(req));
  url.searchParams.set("reason", reason);
  const res = NextResponse.redirect(url);
  res.cookies.delete(DISCORD_STATE_COOKIE);
  res.cookies.delete(DISCORD_VERIFIER_COOKIE);
  return res;
}

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = checkLoginRateLimit(ip);
    if (!limit.allowed) {
      return redirectWithReason(
        req,
        `Zu viele Anmeldeversuche. Bitte warte ${Math.ceil(limit.retryAfterSeconds / 60)} Minute(n).`
      );
    }

    const clientId = process.env.DISCORD_CLIENT_ID?.trim();
    const clientSecret = process.env.DISCORD_CLIENT_SECRET?.trim();
    const origin = getPublicOrigin(req);
    const redirectUri =
      process.env.DISCORD_REDIRECT_URI?.trim() ||
      `${origin}/api/auth/discord/callback`;

    if (!clientId || !clientSecret) {
      return redirectWithReason(
        req,
        "Discord Login ist serverseitig nicht vollständig konfiguriert."
      );
    }

    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const storedState = req.cookies.get(DISCORD_STATE_COOKIE)?.value;
    const codeVerifier = req.cookies.get(DISCORD_VERIFIER_COOKIE)?.value;

    if (
      !code ||
      !state ||
      !storedState ||
      !codeVerifier ||
      state !== storedState
    ) {
      recordLoginFailure(ip);
      return redirectWithReason(
        req,
        "Discord-Anmeldung abgebrochen oder ungültige Sicherheitsprüfung."
      );
    }

    // Exchange code for access token (with PKCE code_verifier)
    const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      }),
    });

    if (!tokenRes.ok) {
      recordLoginFailure(ip);
      return redirectWithReason(
        req,
        "Discord-Token konnte nicht abgerufen werden."
      );
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      recordLoginFailure(ip);
      return redirectWithReason(req, "Ungültige Discord-Antwort.");
    }

    // Fetch Discord user profile
    const userRes = await fetch("https://discord.com/api/users/@me", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });

    if (!userRes.ok) {
      recordLoginFailure(ip);
      return redirectWithReason(
        req,
        "Discord-Profil konnte nicht geladen werden."
      );
    }

    const discordUser = (await userRes.json()) as {
      id?: string;
      username?: string;
      global_name?: string | null;
      avatar?: string | null;
    };

    if (!discordUser.id) {
      recordLoginFailure(ip);
      return redirectWithReason(req, "Keine Discord-ID erhalten.");
    }

    const discordAvatarUrl = discordUser.avatar
      ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png?size=256`
      : null;

    // Look up user by verified discord_id in MariaDB
    let user = await prisma.user.findUnique({
      where: { discord_id: discordUser.id },
    });

    if (!user && isMasterDiscordId(discordUser.id)) {
      const baseUsername = (
        discordUser.username || `user_${discordUser.id.slice(-6)}`
      )
        .toLowerCase()
        .replace(/[^a-z0-9_.-]/g, "")
        .slice(0, 24) || `user_${discordUser.id.slice(-6)}`;

      const existingName = await prisma.user.findUnique({
        where: { username: baseUsername },
        select: { id: true },
      });
      const finalUsername = existingName
        ? `${baseUsername.slice(0, 18)}_${crypto.randomBytes(2).toString("hex")}`
        : baseUsername;

      user = await prisma.user.create({
        data: {
          username: finalUsername,
          display_name:
            discordUser.global_name || discordUser.username || "Leitung",
          discord_id: discordUser.id,
          password_hash: `DISCORD_ONLY_${crypto.randomBytes(32).toString("hex")}`,
          avatar_url: discordAvatarUrl ?? "/default-avatar.svg",
          role_level: 3,
          is_active: true,
        },
      });
    }

    if (!user) {
      recordLoginFailure(ip);
      return redirectWithReason(
        req,
        `Zugriff verweigert: Dein Discord-Account (${discordUser.id}) ist keinem Benutzer zugewiesen.`
      );
    }

    if (
      isMasterDiscordId(discordUser.id) &&
      (user.role_level !== 3 || !user.is_active)
    ) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { role_level: 3, is_active: true },
      });
    }

    if (!user.is_active) {
      recordLoginFailure(ip);
      await createAuditLog({
        actorId: user.id,
        action: "LOGIN_FAILED",
        targetUserId: user.id,
        details: {
          method: "discord",
          discord_id: discordUser.id,
          ip,
          reason: "account_deactivated",
        },
      });
      return redirectWithReason(req, "Dein Account wurde deaktiviert.");
    }

    clearLoginFailures(ip);

    // Sync Discord avatar if user has no locally uploaded custom avatar
    if (
      discordAvatarUrl &&
      (!user.avatar_url ||
        user.avatar_url === "/default-avatar.svg" ||
        user.avatar_url.startsWith("https://cdn.discordapp.com/"))
    ) {
      await prisma.user.update({
        where: { id: user.id },
        data: { avatar_url: discordAvatarUrl },
      });
    }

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
      details: {
        method: "discord",
        discord_id: discordUser.id,
        ip,
      },
    });

    const response = NextResponse.redirect(new URL("/dashboard", origin));
    response.cookies.delete(DISCORD_STATE_COOKIE);
    response.cookies.delete(DISCORD_VERIFIER_COOKIE);
    response.cookies.set(
      SESSION_COOKIE_NAME,
      rawToken,
      getSessionCookieOptions(expiresAt)
    );
    return response;
  } catch (err) {
    console.error("Discord OAuth Error:", err);
    return redirectWithReason(
      req,
      "Fehler bei der Discord-Anmeldung. Bitte versuche es erneut."
    );
  }
}
