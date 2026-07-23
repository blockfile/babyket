# babyket backend — server deployment guide

Run these on the **server** over SSH (not on your Windows machine). Assumes a fresh
**Ubuntu 24.04 LTS** VPS and a sudo-capable user.

Target setup:
- Frontend: `https://babyket.meme` (hosted separately)
- Backend API: `https://api.babyket.meme` → nginx → node on `127.0.0.1:3000`
- Database: **MongoDB Atlas** (managed — nothing to install on the server)

> **DNS first:** create an **A record** for `api.babyket.meme` pointing at the server's
> public IP before the certbot step, and give it a few minutes to propagate.

---

## 0. Prerequisites

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git build-essential curl ufw
```

## 1. Node.js 22 LTS + npm

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # expect v22.x  (backend requires >= 20)
npm -v
```

## 2. MongoDB Atlas (database)

1. Create a cluster at https://www.mongodb.com/atlas (free M0 is fine to start).
2. **Database Access** → add a database user (username + password).
3. **Network Access** → add the server's public IP to the allowlist.
4. Copy the SRV connection string — it goes in `.env` as `MONGODB_URI`
   (`mongodb+srv://user:pass@cluster.xxxx.mongodb.net`).

## 3. pm2 (process manager — keeps the backend running + restarts on boot/crash)

```bash
sudo npm install -g pm2
pm2 -v
```

## 4. nginx + certbot

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

## 5. Create /var/www and clone the backend

```bash
sudo mkdir -p /var/www
sudo chown -R "$USER":"$USER" /var/www
cd /var/www
git clone https://github.com/blockfile/babyket.git
cd babyket
npm install
```

## 6. Configure the environment

```bash
cp .env.example .env
nano .env
```

Set at minimum:
```
PORT=3000

# Keep TRUE until you are ready to move real funds (simulates everything, safe).
DRY_RUN=true

# MongoDB Atlas SRV string (from step 2).
MONGODB_URI=mongodb+srv://user:pass@cluster.xxxx.mongodb.net
MONGODB_DB=babyket

# Mints
TOKEN_MINT=<your BABYKET mint>
KET_MINT=9Pfync3ejPC9eHqVzq3nYQJAhyhjqpnB9UsaSfLxpump

# Frontend origins allowed to call the API (comma-separated).
CORS_ORIGINS=https://babyket.meme,https://www.babyket.meme

# Protects POST /api/run|pause|resume. Generate one: `openssl rand -hex 32`
API_KEY=<long-random-string>

# ── Only when going LIVE (DRY_RUN=false) ──
# RPC_URL=https://<paid-rpc-helius-or-similar>
# WALLET_PRIVATE_KEY=<base58 or JSON-array secret key>
```

> **Leave `DRY_RUN=true` for the first boot.** Flip to `false` only after you've set a
> funded `WALLET_PRIVATE_KEY` and a paid `RPC_URL`, and you've confirmed everything looks
> right. In DRY_RUN nothing on-chain is touched.

## 7. Start with pm2

```bash
cd /var/www/babyket
pm2 start server.js --name babyket
pm2 save
pm2 startup        # prints a `sudo ... ` command — copy/paste & run it to enable on boot
pm2 logs babyket   # watch the logs; Ctrl-C to exit
```

Verify it's up locally:
```bash
curl http://127.0.0.1:3000/        # expect the babyket JSON banner
```

## 8. nginx reverse proxy for api.babyket.meme

```bash
sudo tee /etc/nginx/sites-available/babyket >/dev/null <<'NGINX'
server {
    listen 80;
    listen [::]:80;
    server_name api.babyket.meme;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Server-Sent Events (GET /api/stream): no buffering, keep alive.
        proxy_set_header Connection '';
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 86400;
    }
}
NGINX

sudo ln -sf /etc/nginx/sites-available/babyket /etc/nginx/sites-enabled/babyket
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t           # config test — must say "ok"/"successful"
sudo systemctl reload nginx
```

## 9. Firewall

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable
sudo ufw status
```

Now `http://api.babyket.meme/` should return the babyket banner (once DNS resolves).

## 10. HTTPS with certbot

With the A record for `api.babyket.meme` pointing at this server:

```bash
sudo certbot --nginx -d api.babyket.meme
sudo certbot renew --dry-run    # confirm auto-renewal works
```

certbot rewrites the nginx config for HTTPS and installs auto-renewal. Final check:

```bash
curl https://api.babyket.meme/api/stats
```

Then point the frontend at it (frontend `.env`):
```
VITE_USE_MOCK=false
VITE_API_BASE_URL=https://api.babyket.meme/api
```

---

## Updating the deploy later

```bash
cd /var/www/babyket
git pull
npm install            # if dependencies changed
pm2 restart babyket
```

## Going live (real funds) — checklist
- [ ] Paid `RPC_URL` set (public RPC can't enumerate ~55k $KET accounts).
- [ ] Funded `WALLET_PRIVATE_KEY` set (needs SOL beyond the 20% reserve for first-run ATA rent).
- [ ] `TOKEN_MINT` is the real BABYKET mint; `KET_MINT` correct.
- [ ] `DRY_RUN=false`, then `pm2 restart babyket` and watch `pm2 logs babyket` for the first cycle.
