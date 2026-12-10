interface DiscordEmbed {
  title: string;
  description?: string;
  color: number;
  fields: Array<{ name: string; value: string; inline?: boolean }>;
  timestamp: string;
  footer?: { text: string };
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
  // Automatische Discord-Termin-Erinnerungen sind komplett deaktiviert.
}

export function startAppointmentReminderLoop(): NodeJS.Timeout | null {
  // Automatische Discord-Termin-Erinnerungen sind komplett deaktiviert.
  return null;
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
