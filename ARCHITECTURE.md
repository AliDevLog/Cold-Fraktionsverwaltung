# Architektur-Dokumentation — Fraktionsverwaltung

## 1. System-Überblick

Die Anwendung basiert auf einem gehärteten Full-Stack-Setup mit **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, **Prisma ORM (MySQL/MariaDB)** und einem integrierten **Socket.IO**-Server.

```text
Browser (Next.js App Router + Socket.IO Client)
   │
   ├── HTTP/REST (/api/*) ──▶ Next.js Route Handlers
   │                             ├── Zod Input-Validierung
   │                             ├── requireAuth() / requireRole(1..3)
   │                             ├── Prisma ORM (Prepared Statements)
   │                             └── AuditLog + Socket.IO Broadcast
   │
   └── WebSocket (/socket.io) ─▶ Custom Node.js HTTP Server (server.ts)
                                 ├── Handshake Cookie-Verifizierung
                                 ├── Live-Präsenz (onlineUserIds)
                                 └── Sofort-Kick bei Sperrung
```

---

## 2. Sicherheitsmodell & RBAC

- **Authentifizierung:** Sessions werden als kryptografisch zufällige 32-Byte-Tokens generiert. In der Datenbank (`sessions`) wird ausschließlich der **SHA-256-Hash (`token_hash`)** gespeichert. Das Cookie (`fv_session`) ist `HttpOnly`, `SameSite=Strict` und im Produktivbetrieb `Secure`.
- **Passwort-Hashing:** Ausschließlich **Argon2id** (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 4`).
- **Brute-Force-Schutz:** `POST /api/auth/login` begrenzt Fehlversuche auf maximal **5 Versuche pro 15 Minuten pro IP**.
- **Serverseitige Rechteprüfung:** Jede geschützte Route ruft `requireAuth()` bzw. `requireRole(minLevel)` auf. Dabei wird **bei jedem Request live in der Datenbank** geprüft, ob die Session gültig ist, der User aktiv (`is_active === true`) ist und das erforderliche `role_level` (`1`, `2` oder `3`) besitzt.
- **Anti-Lockout-Schutz:** Der letzte verbleibende aktive Account mit `role_level === 3` kann weder herabgestuft, gesperrt noch gelöscht werden.
- **Sofort-Kick:** Wird ein Account gesperrt, werden sofort alle DB-Sessions gelöscht und alle verbundenen Sockets über das Room-Event `user:kicked` getrennt.
- **Upload-Sicherheit:** `POST /api/user/avatar` prüft Dateigröße (max. 2 MB) und echte Magic Bytes (JPEG, PNG, WebP), skaliert serverseitig mit `sharp` auf `256×256` `.webp` und speichert unter einer zufälligen UUID.

---

## 3. Neue Module andocken (Erweiterbarkeit)

Unter `src/modules/_template/` liegt eine vollständige Vorlage, um neue Fachmodule (z. B. **Fraktionsliste**, **Sanktionssystem**, **Beschwerdemanagement**) modular anzudocken, ohne Auth, Layout oder Rechtesystem neu schreiben zu müssen:

### Schritt-für-Schritt-Anleitung

1. **Modul-Ordner anlegen:**
   Kopiere `src/modules/_template/` nach `src/modules/<modulname>/`.
2. **Backend-Route erstellen:**
   Erstelle `src/app/api/modules/<modulname>/route.ts` und schütze sie mit `requireRole(minLevel)`:
   ```ts
   const { user } = await requireRole(2); // z. B. ab Rang 2
   ```
   Nutze `zod` für die Input-Validierung, `prisma` für Datenbankabfragen, `createAuditLog(...)` für das Audit-Log und `emitSocketEvent(...)` für Live-Updates.
3. **Frontend-Seite anlegen:**
   Erstelle `src/app/dashboard/modules/<modulname>/page.tsx` und rendere dort deine Modul-Komponente. Sie läuft automatisch innerhalb von `RealtimeProvider` und `DashboardShell` (inkl. Sidebar, Topbar, Profil-Dropdown und Sofort-Kick-Schutz).
4. **Echtzeit-Events abonnieren:**
   Nutze `useRealtime()` (`const { socket, user, onlineUserIds } = useRealtime()`) wie in `src/modules/_template/useModuleSocket.ts`, um Live-Events zu empfangen.
5. **In der Sidebar registrieren:**
   Füge das Modul in `src/modules/registry.ts` zum Array `REGISTERED_MODULES` hinzu:
   ```ts
   {
     id: "sanktionen",
     name: "Sanktionssystem",
     href: "/dashboard/modules/sanktionen",
     minRole: 2,
   }
   ```
   Die Sidebar blendet den Eintrag automatisch nur für Benutzer ein, deren `role_level >= minRole` ist.

---

## 4. Automatische globale Kalender-Termine aus Modulen

Wenn ein zukünftiges Modul (z. B. Sanktionssystem, Fraktionsgespräche, Konzepte) einen Termin erzeugt, der automatisch für alle sichtbar im **Terminkalender** erscheinen soll, nutze den zentralen Helper aus `src/lib/appointments.ts`:

```ts
import { createGlobalCalendarAppointment } from "@/lib/appointments";

await createGlobalCalendarAppointment({
  title: "Modultitel: Ereignis",
  description: "Optionale Details",
  startsAt: new Date(isoDateString),
  createdById: user.id,
  source: "modulname",
});
```

Der Helper legt den Termin automatisch mit `is_global: true` in `appointments` an, protokolliert ihn in `audit_logs` und sendet ihn per Socket.IO (`appointment:created`) live an alle verbundenen Clients.
