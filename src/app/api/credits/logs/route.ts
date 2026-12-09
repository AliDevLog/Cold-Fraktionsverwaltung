import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";

const CREDIT_LOG_ACTIONS = [
  "CREDIT_PAYMENT",
  "CREDIT_CREATED",
  "CREDIT_DELETED",
] as const;

export async function GET(req: NextRequest) {
  try {
    await requireRole(1);

    const { searchParams } = new URL(req.url);
    const action = searchParams.get("action")?.trim() || undefined;
    const limitParam = parseInt(searchParams.get("limit") || "150", 10);
    const limit = Number.isFinite(limitParam)
      ? Math.min(Math.max(limitParam, 1), 300)
      : 150;

    const logs = await prisma.auditLog.findMany({
      where: {
        action: action
          ? action
          : { in: [...CREDIT_LOG_ACTIONS] },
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
    });

    return NextResponse.json({ logs });
  } catch (err) {
    return handleApiError(err);
  }
}
