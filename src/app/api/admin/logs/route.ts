import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await requireRole(3);

    const { searchParams } = new URL(req.url);
    const action = searchParams.get("action")?.trim() || undefined;
    const actorId = searchParams.get("actorId")?.trim() || undefined;
    const limitParam = parseInt(searchParams.get("limit") || "100", 10);
    const limit = Number.isFinite(limitParam)
      ? Math.min(Math.max(limitParam, 1), 200)
      : 100;

    const [logs, actors] = await Promise.all([
      prisma.auditLog.findMany({
        where: {
          ...(action ? { action } : {}),
          ...(actorId ? { actor_id: actorId } : {}),
        },
        take: limit,
        orderBy: { created_at: "desc" },
        include: {
          actor: {
            select: {
              id: true,
              username: true,
              display_name: true,
              avatar_url: true,
              role_level: true,
            },
          },
        },
      }),
      prisma.user.findMany({
        select: {
          id: true,
          username: true,
          display_name: true,
        },
        orderBy: { display_name: "asc" },
      }),
    ]);

    return NextResponse.json({ logs, actors });
  } catch (err) {
    return handleApiError(err);
  }
}
