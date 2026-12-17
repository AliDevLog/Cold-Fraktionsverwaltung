import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import type { FactionMemberListItem, FactionType } from "@/types/app";

const USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

function parseMembers(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export async function GET() {
  try {
    await requireRole(1);

    const factions = await prisma.faction.findMany({
      orderBy: { name: "asc" },
      include: {
        member_list: {
          include: {
            updated_by: { select: USER_REF_SELECT },
          },
        },
      },
    });

    const items: FactionMemberListItem[] = factions.map((f) => ({
      id: f.id,
      name: f.name,
      short_code: f.short_code,
      faction_type: f.faction_type as FactionType,
      is_active: f.is_active,
      logo_url: f.logo_url,
      color_hex: f.color_hex,
      members: parseMembers(f.member_list?.members),
      updated_at: f.member_list?.updated_at.toISOString() ?? null,
      updated_by: f.member_list?.updated_by ?? null,
    }));

    return NextResponse.json({ factions: items });
  } catch (err) {
    return handleApiError(err);
  }
}
