import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const existing = await prisma.poll.findUnique({
      where: { id },
      select: { id: true, title: true, created_by_id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Abstimmung nicht gefunden." },
        { status: 404 }
      );
    }

    if (existing.created_by_id !== user.id && user.role_level < 3) {
      return NextResponse.json(
        { error: "Du darfst diese Abstimmung nicht löschen." },
        { status: 403 }
      );
    }

    await prisma.poll.delete({ where: { id } });

    await createAuditLog({
      actorId: user.id,
      action: "POLL_DELETED",
      details: {
        poll_id: id,
        title: existing.title,
      },
    });

    emitSocketEvent("poll:deleted", { id });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
