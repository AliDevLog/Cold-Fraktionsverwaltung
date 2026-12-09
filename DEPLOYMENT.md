# Deployment- & Lokal-Anleitung — Fraktionsverwaltung

Diese Anwendung ist so konfiguriert, dass sie **sowohl lokal** (`http://localhost:3000`) als auch **veröffentlicht im Internet** (`https://deine-domain.de`) parallel betrieben werden kann.

---

## 1. Lokal nutzen (Entwicklung oder lokaler Betrieb)

1. In `.env` setzen:
   ```env
   DATABASE_URL="mysql://fraktion:DEIN_PASSWORT@127.0.0.1:3306/Fraktionsverwaltung"
   PORT=3000
   COOKIE_SECURE=false
   APP_URL=""
   DISCORD_CLIENT_ID="DEINE_CLIENT_ID"
   DISCORD_CLIENT_SECRET="DEIN_CLIENT_SECRET"
   DISCORD_REDIRECT_URI=""
   ```
2. Starten:
   - Entwicklungsmodus: `npm.cmd run dev`
   - Lokaler Produktionsmodus (schneller): `npm.cmd run build` und danach `npm.cmd run start`

---

## 2. Veröffentlichen (Live-Server / VPS mit Domain & HTTPS)

### A. Discord Developer Portal
Unter **OAuth2 → Redirects** beide URLs gleichzeitig eintragen (so funktionieren Lokal & Live parallel):
- `http://localhost:3000/api/auth/discord/callback`
- `https://deine-domain.de/api/auth/discord/callback`

*(Da `DISCORD_REDIRECT_URI` leer bleiben kann, erkennt der Server über `APP_URL` bzw. die `x-forwarded-*`-Header automatisch, ob er lokal oder über deine Domain aufgerufen wird.)*

### B. Produktions-`.env` auf dem Live-Server
```env
DATABASE_URL="mysql://fraktion:STARKES_DB_PASSWORT@127.0.0.1:3306/Fraktionsverwaltung"
PORT=3000
APP_URL="https://deine-domain.de"
COOKIE_SECURE=true
DISCORD_CLIENT_ID="DEINE_CLIENT_ID"
DISCORD_CLIENT_SECRET="DEIN_CLIENT_SECRET"
DISCORD_REDIRECT_URI=""
```

### C. Build & Start auf dem Server
```bash
npm install
npx prisma db push
npm run build
npm run start
```
*(Im Produktionsmodus bindet `server.ts` automatisch auf `0.0.0.0:3000`.)*

### D. Reverse Proxy (Nginx-Beispiel für HTTPS + Socket.IO WebSockets)
```nginx
server {
    listen 443 ssl http2;
    server_name deine-domain.de;

    client_max_body_size 15M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
    }
}
```

### E. Healthcheck
- `GET /api/health` prüft den Server & die MariaDB-Verbindung (`200 OK` `{ "status": "ok", "db": "connected" }`).
