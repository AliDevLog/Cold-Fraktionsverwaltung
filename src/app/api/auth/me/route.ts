import { NextRequest, NextResponse } from "next/server";
import { AuthError, handleApiError, requireAuth } from "@/lib/auth";
import { getOnlineUserIds } from "@/lib/socket-server";

export async function GET(req: NextRequest) {
  try {
    const { user } = await requireAuth();
    return NextResponse.json({
      authenticated: true,
      user,
      onlineUserIds: getOnlineUserIds(),
    });
  } catch (err) {
    const silent = req.nextUrl.searchParams.get("silent") === "1";
    if (silent && err instanceof AuthError && err.status === 401) {
      return NextResponse.json({
        authenticated: false,
        user: null,
        onlineUserIds: [],
      });
    }
    return handleApiError(err);
  }
}
