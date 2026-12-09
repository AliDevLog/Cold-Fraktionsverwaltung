import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  DISCORD_STATE_COOKIE,
  DISCORD_VERIFIER_COOKIE,
  getPublicOrigin,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  const origin = getPublicOrigin(req);
  const redirectUri =
    process.env.DISCORD_REDIRECT_URI?.trim() ||
    `${origin}/api/auth/discord/callback`;

  if (!clientId) {
    return NextResponse.redirect(
      new URL(
        "/?reason=" +
          encodeURIComponent(
            "Discord Login ist noch nicht konfiguriert (DISCORD_CLIENT_ID fehlt in .env)."
          ),
        req.url
      )
    );
  }

  const state = crypto.randomBytes(32).toString("hex");
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: "identify",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });

  const response = NextResponse.redirect(
    `https://discord.com/oauth2/authorize?${params.toString()}`
  );

  const isProd = process.env.NODE_ENV === "production";
  const cookieOpts = {
    httpOnly: true,
    secure: isProd && process.env.COOKIE_SECURE !== "false",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 600,
  };

  response.cookies.set(DISCORD_STATE_COOKIE, state, cookieOpts);
  response.cookies.set(DISCORD_VERIFIER_COOKIE, codeVerifier, cookieOpts);

  return response;
}
