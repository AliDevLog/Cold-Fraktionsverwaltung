import { NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { getOnlineUserIds } from "@/lib/socket-server";

export async function GET() {
  try {
    const { user } = await requireAuth();
    return NextResponse.json({
      user,
      onlineUserIds: getOnlineUserIds(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
