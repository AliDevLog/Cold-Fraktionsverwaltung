import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateCapCategorySchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

export async function PUT(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = updateCapCategorySchema.parse(body);

    const config = await prisma.capCategoryConfig.upsert({
      where: { key: data.key },
      update: {
        tab_label: data.tab_label,
        title: data.title,
        description: data.description,
        state_label: data.state_label,
      },
      create: {
        key: data.key,
        tab_label: data.tab_label,
        title: data.title,
        description: data.description,
        state_label: data.state_label,
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "CAP_CATEGORY_UPDATED",
      details: {
        key: config.key,
        tab_label: config.tab_label,
        title: config.title,
      },
    });

    emitSocketEvent("cap:category_updated", config);

    return NextResponse.json({ config });
  } catch (err) {
    return handleApiError(err);
  }
}
