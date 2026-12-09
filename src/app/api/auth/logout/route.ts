import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getSessionCookieOptions,
  hashToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (rawToken) {
      const tokenHash = hashToken(rawToken);
      await prisma.session.deleteMany({
        where: { token_hash: tokenHash },
      });
    }

    const response = NextResponse.json({ success: true });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      "",
      getSessionCookieOptions(new Date(0))
    );
    return response;
  } catch {
    return NextResponse.json({ success: true });
  }
}
