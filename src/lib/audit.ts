import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { emitSocketEvent } from "@/lib/socket-server";

export type AuditAction =
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "USER_CREATED"
  | "ROLE_UPDATED"
  | "USER_BANNED"
  | "USER_UNBANNED"
  | "USER_DELETED"
  | "PASSWORD_RESET"
  | "AVATAR_CHANGED"
  | "PASSWORD_CHANGED"
  | "PROFILE_UPDATED";

export interface CreateAuditLogInput {
  actorId: string;
  action: AuditAction | string;
  targetUserId?: string | null;
  details?: Record<string, unknown> | null;
}

export async function createAuditLog(input: CreateAuditLogInput) {
  const log = await prisma.auditLog.create({
    data: {
      actor_id: input.actorId,
      action: input.action,
      target_user_id: input.targetUserId ?? null,
      details: input.details
        ? (input.details as Prisma.InputJsonValue)
        : Prisma.JsonNull,
    },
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

  emitSocketEvent("audit:new", log);
  return log;
}
