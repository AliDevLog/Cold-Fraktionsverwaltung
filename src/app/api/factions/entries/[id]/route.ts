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

    const existing = await prisma.factionEntry.findUnique({
      where: { id },
      include: {
        faction: {
          select: { id: true, name: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Eintrag nicht gefunden." },
        { status: 404 }
      );
    }

    await prisma.factionEntry.delete({ where: { id } });

    await createAuditLog({
      actorId: user.id,
      action: "FACTION_ENTRY_DELETED",
      details: {
        entry_id: id,
        faction_id: existing.faction_id,
        faction_name: existing.faction.name,
        category: existing.category,
        description: existing.description,
        amount: existing.amount,
      },
    });

    emitSocketEvent("faction_entry:deleted", { id });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
