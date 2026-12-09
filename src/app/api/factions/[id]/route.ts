import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateFactionSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "factions");

async function safeUnlinkLogo(url: string | null) {
  if (!url || !url.startsWith("/uploads/factions/")) return;
  const target = path.join(UPLOAD_DIR, path.basename(url));
  if (target.startsWith(UPLOAD_DIR)) {
    await fs.unlink(target).catch(() => {});
  }
}

const USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const body = await req.json();
    const data = updateFactionSchema.parse(body);

    const existing = await prisma.faction.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Fraktion nicht gefunden." },
        { status: 404 }
      );
    }

    const updated = await prisma.faction.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.short_code !== undefined
          ? { short_code: data.short_code }
          : {}),
        ...(data.faction_type !== undefined
          ? { faction_type: data.faction_type }
          : {}),
        ...(data.is_active !== undefined ? { is_active: data.is_active } : {}),
        ...(data.logo_url !== undefined ? { logo_url: data.logo_url } : {}),
        ...(data.leaders !== undefined
          ? { leaders: data.leaders as Prisma.InputJsonValue }
          : {}),
        ...(data.color_hex !== undefined ? { color_hex: data.color_hex } : {}),
        ...(data.color_id !== undefined ? { color_id: data.color_id } : {}),
        ...(data.radio_freq !== undefined
          ? { radio_freq: data.radio_freq }
          : {}),
        ...(data.location !== undefined ? { location: data.location } : {}),
      },
      include: {
        created_by: { select: USER_REF_SELECT },
      },
    });

    if (
      data.logo_url !== undefined &&
      existing.logo_url &&
      existing.logo_url !== data.logo_url
    ) {
      await safeUnlinkLogo(existing.logo_url);
    }

    await createAuditLog({
      actorId: user.id,
      action: "FACTION_UPDATED",
      details: {
        faction_id: id,
        name: updated.name,
      },
    });

    emitSocketEvent("faction:updated", updated);

    return NextResponse.json({ faction: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const existing = await prisma.faction.findUnique({
      where: { id },
      select: { id: true, name: true, logo_url: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Fraktion nicht gefunden." },
        { status: 404 }
      );
    }

    await prisma.faction.delete({ where: { id } });
    await safeUnlinkLogo(existing.logo_url);

    if (
      data.logo_url !== undefined &&
      existing.logo_url &&
      existing.logo_url !== data.logo_url
    ) {
      await safeUnlinkLogo(existing.logo_url);
    }

    await createAuditLog({
      actorId: user.id,
      action: "FACTION_DELETED",
      details: {
        faction_id: id,
        name: existing.name,
      },
    });

    emitSocketEvent("faction:deleted", { id });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
