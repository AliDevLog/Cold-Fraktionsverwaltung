import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth, SAFE_USER_SELECT } from "@/lib/auth";
import { getOnlineUserIds } from "@/lib/socket-server";

export async function GET() {
  try {
    await requireAuth();

    const users = await prisma.user.findMany({
      select: SAFE_USER_SELECT,
      orderBy: [{ role_level: "desc" }, { display_name: "asc" }],
    });

    return NextResponse.json({
      users,
      onlineUserIds: getOnlineUserIds(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
