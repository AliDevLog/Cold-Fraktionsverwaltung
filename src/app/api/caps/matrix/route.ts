import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { upsertFactionMatrixCapSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

export async function PUT(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = upsertFactionMatrixCapSchema.parse(body);

    if (data.row_faction_id === data.col_faction_id) {
      return NextResponse.json(
        { error: "Eine Fraktion kann kein Cap gegen sich selbst haben." },
        { status: 400 }
      );
    }

    const cap = await prisma.factionMatrixCap.upsert({
      where: {
        row_faction_id_col_faction_id: {
          row_faction_id: data.row_faction_id,
          col_faction_id: data.col_faction_id,
        },
      },
      update: {
        cap_value: data.cap_value,
      },
      create: {
        row_faction_id: data.row_faction_id,
        col_faction_id: data.col_faction_id,
        cap_value: data.cap_value,
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "MATRIX_CAP_UPDATED",
      details: {
        row_faction_id: data.row_faction_id,
        col_faction_id: data.col_faction_id,
        cap_value: data.cap_value,
      },
    });

    emitSocketEvent("cap:matrix_updated", cap);

    return NextResponse.json({ cap });
  } catch (err) {
    return handleApiError(err);
  }
}
