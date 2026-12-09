import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  handleApiError,
  hashPassword,
  requireRole,
  SAFE_USER_SELECT,
  toSafeUser,
} from "@/lib/auth";
import { createUserSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent, getOnlineUserIds } from "@/lib/socket-server";

export async function GET() {
  try {
    await requireRole(3);

    const users = await prisma.user.findMany({
      select: SAFE_USER_SELECT,
      orderBy: [{ role_level: "desc" }, { created_at: "asc" }],
    });

    return NextResponse.json({
      users,
      onlineUserIds: getOnlineUserIds(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user: actor } = await requireRole(3);
    const body = await req.json();
    const data = createUserSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { username: data.username },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Dieser Benutzername ist bereits vergeben." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(data.password);

    const created = await prisma.user.create({
      data: {
        username: data.username,
        display_name: data.display_name,
        password_hash: passwordHash,
        avatar_url: "/default-avatar.svg",
        role_level: data.role_level,
        is_active: true,
      },
      select: SAFE_USER_SELECT,
    });

    const safeUser = toSafeUser(created);

    await createAuditLog({
      actorId: actor.id,
      action: "USER_CREATED",
      targetUserId: safeUser.id,
      details: {
        username: safeUser.username,
        display_name: safeUser.display_name,
        role_level: safeUser.role_level,
      },
    });

    emitSocketEvent("user:created", safeUser);

    return NextResponse.json({ user: safeUser }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
