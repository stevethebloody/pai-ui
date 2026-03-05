# PAI UI — Pi Deployment Guide

## Prerequisites (run once on Pi via SSH)

```bash
# Install cage and Chromium
sudo apt update
sudo apt install -y cage chromium-browser

# Create majel user if it doesn't exist
sudo useradd -m -s /bin/bash majel

# Allow majel to shutdown without a password prompt
echo "majel ALL=(ALL) NOPASSWD: /sbin/shutdown" | sudo tee /etc/sudoers.d/majel-shutdown
sudo chmod 440 /etc/sudoers.d/majel-shutdown

# Enable lingering so /run/user/1000 persists across logins
sudo loginctl enable-linger majel
```

## Deploy project to Pi

```bash
# From your dev Mac (update PI_IP to your Pi's IP)
PI_IP=192.168.1.33
rsync -av ~/pai-ui/ majel@${PI_IP}:/home/majel/pai-ui/
```

## Install systemd services

```bash
# SSH into Pi as root or with sudo
ssh majel@${PI_IP}

sudo cp /home/majel/pai-ui/systemd/pai-ui.service   /etc/systemd/system/
sudo cp /home/majel/pai-ui/systemd/pai-cage.service  /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable pai-ui.service pai-cage.service

# Start the server now (cage needs a reboot or manual start)
sudo systemctl start pai-ui.service

# Verify server is running
curl http://localhost:3000/
# Expected: HTML response with MAJEL in title
```

## Verify Chromium path

Chromium may be at `/usr/bin/chromium-browser` or `/usr/bin/chromium` depending on installation:

```bash
which chromium-browser || which chromium
```

If the path is `/usr/bin/chromium` (not `chromium-browser`), update the ExecStart in `pai-cage.service` before installing.

## Update gateway IP before deploying

In `~/pai-ui/js/app.js` line 7, update `GATEWAY_URL` to the correct IP:

```javascript
// Dev machine:
const GATEWAY_URL = 'http://192.168.1.23:8892';

// After Mac Studio arrives:
const GATEWAY_URL = 'http://mac-studio.local:8892';
```

Rsync again after changing.

## First boot

```bash
sudo reboot
```

After reboot (30–60 seconds):
- Display should show PAI UI — dark background, status bar, avatar panel, dock buttons
- Status chips will show amber (connecting...) then red (offline) until gateway is running
- Clock should tick

## Post-deploy verification checklist

- [ ] UI renders at 800×480 with no overflow or clipping
- [ ] Clock ticks every second in top-right
- [ ] Status chips update within 5s of gateway state change
- [ ] Avatar shows teal wireframe silhouette with idle breathing animation
- [ ] Pressing PTT button: avatar shifts to amber (listening state), `.listening` class on button
- [ ] Releasing PTT: avatar shifts to white spinning (processing)
- [ ] Majel responds via speakers, avatar shifts to speaking, then back to idle
- [ ] New Session button clears response text, appends "New session started."
- [ ] Shutdown: first tap → label changes to CONFIRM? with red pulse; second tap → Pi shuts down
- [ ] HA button appends "[HA Control — coming in Phase 3]"
- [ ] After reboot: both services restart automatically (`systemctl status pai-ui pai-cage`)

## Updating the UI

```bash
# Make changes on dev Mac, then rsync
PI_IP=192.168.1.33
rsync -av ~/pai-ui/ majel@${PI_IP}:/home/majel/pai-ui/

# Restart server on Pi (cage/Chromium reloads on refresh)
ssh majel@${PI_IP} "sudo systemctl restart pai-ui.service"
# Then refresh Chromium (or restart pai-cage.service for a full restart)
```

## Phase 3 — Home Assistant

When Phase 3 arrives, replace the HA placeholder in `js/app.js`:
- `btn-ha` click handler → open a modal with scene/device buttons
- Each HA button POSTs to `http://192.168.1.44:8123/api/conversation/process`
- HA token stored in `~/.claude/.env` as `HA_TOKEN`

## Phase 2 — Session memory

When Phase 2 arrives:
- Gateway `/voice` response will include JSON transcript alongside audio → append to response panel
- `btn-new-session` → POST to gateway `/session/new`
