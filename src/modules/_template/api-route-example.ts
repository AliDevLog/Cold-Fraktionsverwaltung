import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireRole } from "@/lib/auth";
import { emitSocketEvent } from "@/lib/socket-server";

const pingSchema = z.object({
  message: z.string().trim().min(1).max(120).optional(),
});

/**
 * Beispiel-API-Handler für ein neues Modul.
 * Demonstriert `requireRole(1)`, Zod-Validierung und Socket.IO-Broadcast.
 */
export async function handleTemplateGet() {
  try {
    const { user } = await requireRole(1);
    return NextResponse.json({
      module: "_template",
      status: "ready",
      requestedBy: user.username,
      roleLevel: user.role_level,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function handleTemplatePost(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const { message } = pingSchema.parse(body);

    const payload = {
      by: user.display_name,
      message: message ?? "Live-Testsignal",
      at: new Date().toISOString(),
    };

    emitSocketEvent("module:template:ping", payload);
    return NextResponse.json({ ok: true, payload });
  } catch (err) {
    return handleApiError(err);
  }
}
