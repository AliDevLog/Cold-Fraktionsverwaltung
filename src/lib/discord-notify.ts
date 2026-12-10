import { prisma } from "@/lib/prisma";

const REMINDER_WINDOW_MS = 30 * 60 * 1000; // 30 Minuten vorher
const GRACE_PAST_MS = 5 * 60 * 1000; // Bis zu 5 Min Toleranz nach Startzeit
const CHECK_INTERVAL_MS = 30 * 1000; // Alle 30 Sekunden prüfen

interface DiscordEmbed {
  title: string;
  description?: string;
  color: number;
  fields: Array<{ name: string; value: string; inline?: boolean }>;
  timestamp: string;
  footer?: { text: string };
}

async function sendDiscordDM(
  botToken: string,
  discordUserId: string,
  embed: DiscordEmbed
): Promise<void> {
  const channelRes = await fetch("https://discord.com/api/v10/users/@me/channels", {
    method: "POST",
    headers: {
      Authorization: `Bot ${botToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ recipient_id: discordUserId }),
  });

  if (!channelRes.ok) {
    console.warn(
      `[Discord-Reminder] DM-Channel für ${discordUserId} fehlgeschlagen (${channelRes.status})`
    );
    return;
  }

  const dmChannel = (await channelRes.json()) as { id?: string };
  if (!dmChannel.id) return;

  const msgRes = await fetch(
    `https://discord.com/api/v10/channels/${dmChannel.id}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bot ${botToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ embeds: [embed] }),
    }
  );

  if (!msgRes.ok) {
    const errBody = await msgRes.text().catch(() => "");
    console.warn(
      `[Discord-Reminder] DM senden an ${discordUserId} fehlgeschlagen (${msgRes.status}): ${errBody}`
    );
  }
}

async function sendDiscordWebhook(
  webhookUrl: string,
  content: string | undefined,
  embed: DiscordEmbed
): Promise<void> {
  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...(content ? { content } : {}),
      embeds: [embed],
    }),
  });

  if (!res.ok) {
    console.warn(`[Discord-Reminder] Webhook fehlgeschlagen (${res.status})`);
  }
}

export async function checkAndSendAppointmentReminders(): Promise<void> {
  const botToken = process.env.DISCORD_BOT_TOKEN?.trim() || "";
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL?.trim() || "";
  if (!botToken && !webhookUrl) return;

  const now = new Date();
  const in30Min = new Date(now.getTime() + REMINDER_WINDOW_MS);
  const fiveMinAgo = new Date(now.getTime() - GRACE_PAST_MS);

  const dueAppointments = await prisma.appointment.findMany({
    where: {
      discord_notified_at: null,
      starts_at: {
        gt: fiveMinAgo,
        lte: in30Min,
      },
    },
    include: {
      created_by: {
        select: {
          id: true,
          display_name: true,
          discord_id: true,
        },
      },
    },
    take: 25,
  });

  if (dueAppointments.length === 0) return;

  for (const appt of dueAppointments) {
    const claimed = await prisma.appointment.updateMany({
      where: { id: appt.id, discord_notified_at: null },
      data: { discord_notified_at: now },
    });
    if (claimed.count === 0) continue;

    const unixTs = Math.floor(appt.starts_at.getTime() / 1000);
    const appUrl = process.env.APP_URL?.trim().replace(/\/+$/, "");

    const embed: DiscordEmbed = {
      title: `⏰ Termin-Erinnerung: ${appt.title}`,
      description: appt.description
        ? appt.description.slice(0, 1500)
        : "Dein eingetragener Termin beginnt in Kürze.",
      color: appt.is_global ? 0x3b82f6 : 0xf59e0b,
      fields: [
        {
          name: "Beginn",
          value: `<t:${unixTs}:F> (<t:${unixTs}:R>)`,
          inline: true,
        },
        {
          name: "Typ",
          value: appt.is_global ? "Globaler Termin" : "Persönlicher Termin",
          inline: true,
        },
        ...(appUrl
          ? [
              {
                name: "Link",
                value: `${appUrl}${appt.link_url || "/dashboard/appointments"}`,
                inline: false,
              },
            ]
          : []),
      ],
      timestamp: now.toISOString(),
      footer: { text: "Cold Fraktionsverwaltung · Termin-Erinnerung" },
    };

    if (botToken) {
      if (appt.is_global) {
        const users = await prisma.user.findMany({
          where: { is_active: true, discord_id: { not: null } },
          select: { discord_id: true },
        });
        const uniqueIds = Array.from(
          new Set(
            users
              .map((u) => u.discord_id)
              .filter((id): id is string => Boolean(id))
          )
        );
        await Promise.allSettled(
          uniqueIds.map((discordId) => sendDiscordDM(botToken, discordId, embed))
        );
      } else if (appt.created_by.discord_id) {
        await sendDiscordDM(botToken, appt.created_by.discord_id, embed).catch(
          () => {}
        );
      }
    }

    if (webhookUrl) {
      const mention =
        !appt.is_global && appt.created_by.discord_id
          ? `<@${appt.created_by.discord_id}>`
          : undefined;
      await sendDiscordWebhook(webhookUrl, mention, embed).catch(() => {});
    }
  }
}

export function startAppointmentReminderLoop(): NodeJS.Timeout {
  // Initial check 5 seconds after startup, then every 30 seconds
  const initialTimer = setTimeout(() => {
    checkAndSendAppointmentReminders().catch((err) =>
      console.error("[Discord-Reminder] Fehler:", err)
    );
  }, 5000);
  initialTimer.unref?.();

  const interval = setInterval(() => {
    checkAndSendAppointmentReminders().catch((err) =>
      console.error("[Discord-Reminder] Fehler:", err)
    );
  }, CHECK_INTERVAL_MS);
  interval.unref?.();

  return interval;
}

export async function sendFactionStrikeWebhookNotification(input: {
  factionName: string;
  shortCode: string;
  activeStrikes: number;
  maxStrikes: number;
  reason: string;
  penaltyText?: string | null;
  expiresAt: Date;
  issuedBy: string;
}): Promise<void> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL?.trim() || "";
  if (!webhookUrl) return;

  const isMaxReached = input.activeStrikes >= input.maxStrikes;
  const expiresUnix = Math.floor(input.expiresAt.getTime() / 1000);
  const appUrl = process.env.APP_URL?.trim().replace(/\/+$/, "");

  const embed: DiscordEmbed = {
    title: isMaxReached
      ? `🚨 MAXIMALE STRIKES ERREICHT (${input.activeStrikes}/${input.maxStrikes}): ${input.factionName}`
      : `⚠️ Neuer Fraktions-Strike (${input.activeStrikes}/${input.maxStrikes}): ${input.factionName}`,
    description: input.reason.slice(0, 1000),
    color: isMaxReached ? 0xef4444 : 0xf59e0b,
    fields: [
      {
        name: "Fraktion",
        value: `${input.factionName} [${input.shortCode}]`,
        inline: true,
      },
      {
        name: "Aktive Strikes",
        value: `**${input.activeStrikes} / ${input.maxStrikes}**`,
        inline: true,
      },
      {
        name: "Läuft ab am",
        value: `<t:${expiresUnix}:D> (<t:${expiresUnix}:R>)`,
        inline: true,
      },
      ...(input.penaltyText
        ? [
            {
              name: "Zusatzsanktion",
              value: input.penaltyText,
              inline: false,
            },
          ]
        : []),
      {
        name: "Ausgestellt von",
        value: input.issuedBy,
        inline: true,
      },
      ...(appUrl
        ? [
            {
              name: "Modul-Link",
              value: `${appUrl}/dashboard/modules/sanctions`,
              inline: false,
            },
          ]
        : []),
    ],
    timestamp: new Date().toISOString(),
    footer: { text: "Cold Fraktionsverwaltung · Sanktions- & Strike-System" },
  };

  await sendDiscordWebhook(webhookUrl, undefined, embed).catch(() => {});
}
