import { checkAndSendAppointmentReminders } from "../src/lib/discord-notify";
import { prisma } from "../src/lib/prisma";

async function main() {
  const botSet = Boolean(process.env.DISCORD_BOT_TOKEN?.trim());
  const webhookSet = Boolean(process.env.DISCORD_WEBHOOK_URL?.trim());

  console.log("DISCORD_BOT_TOKEN gesetzt:", botSet ? "JA" : "NEIN");
  console.log("DISCORD_WEBHOOK_URL gesetzt:", webhookSet ? "JA" : "NEIN");

  if (!botSet && !webhookSet) {
    console.error(
      "Fehler: Bitte mindestens DISCORD_BOT_TOKEN oder DISCORD_WEBHOOK_URL in .env eintragen."
    );
    process.exit(1);
  }

  const demoArg = process.argv.includes("--demo");
  if (demoArg) {
    const user = await prisma.user.findFirst({
      where: { is_active: true, discord_id: { not: null } },
      select: { id: true, display_name: true, discord_id: true },
    });
    if (!user) {
      console.error("Kein aktiver User mit discord_id in der Datenbank gefunden.");
      process.exit(1);
    }

    const testAppt = await prisma.appointment.create({
      data: {
        title: "Test-Termin (Discord-Erinnerung)",
        description: "Automatischer Testlauf über das Terminal.",
        starts_at: new Date(Date.now() + 15 * 60 * 1000),
        is_global: false,
        created_by_id: user.id,
      },
    });

    console.log(
      `Temporärer Test-Termin erstellt (${testAppt.id}) für ${user.display_name} (${user.discord_id}).`
    );
    await checkAndSendAppointmentReminders();
    await prisma.appointment.delete({ where: { id: testAppt.id } });
    console.log("Test-Erinnerung ausgeführt und Test-Termin wieder gelöscht.");
  } else {
    await checkAndSendAppointmentReminders();
    console.log("Prüfung für fällige Termine (<= 30 Min) abgeschlossen.");
  }
}

main()
  .catch((err) => {
    console.error("Test fehlgeschlagen:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
