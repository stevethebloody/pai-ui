/**
 * PAI Touchscreen UI — main app
 * Handles: clock, state machine, health polling, PTT recording, buttons
 */

// ── Config ────────────────────────────────────────────────────
const GATEWAY_URL        = 'http://192.168.1.23:8892';
const LOCAL_URL          = 'http://localhost:3000';
const HEALTH_INTERVAL_MS = 5000;

// ── State ─────────────────────────────────────────────────────
let appState = 'connecting';

// ── Clock ─────────────────────────────────────────────────────
function updateClock() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  document.getElementById('clock').textContent = `${h}:${m}`;
}

// ── Status chips ──────────────────────────────────────────────
function setChip(id, status) {
  const chip = document.getElementById(id);
  if (!chip) return;
  chip.className = `status-chip ${status}`;
}

function setMajelState(state, label) {
  appState = state;
  document.getElementById('majel-state').textContent = `▸ ${label.toUpperCase()}`;

  const nameEl = document.getElementById('majel-name');
  const colors = {
    connecting:  '#888888',
    idle:        '#00FF88',
    listening:   '#FF9500',
    processing:  '#FFFFFF',
    speaking:    '#FF9500',
    error:       '#FF4E00',
  };
  const color = colors[state] || '#00FF88';
  nameEl.style.color = color;
  nameEl.style.textShadow = `0 0 8px ${color}`;

  if (typeof setAvatarState === 'function') setAvatarState(state);
}

// ── Health polling ────────────────────────────────────────────
async function pollHealth() {
  try {
    const res = await fetch(`${GATEWAY_URL}/health`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error('not ok');
    const data = await res.json();

    const isGatewayOk = data.gateway === 'ok';
    const isWhisperOk = data.services?.whisper === 'ok';
    const isOllamaOk  = data.services?.ollama === 'ok';
    const isTtsOk     = data.services?.tts === 'ok';

    setChip('chip-pipeline', (isWhisperOk && isTtsOk) ? 'ok' : 'error');
    setChip('chip-gateway',  isGatewayOk ? 'ok' : 'error');
    setChip('chip-ollama',   isOllamaOk  ? 'ok' : 'error');

    if (appState === 'connecting' || appState === 'error') {
      setMajelState('idle', 'ready');
    }
  } catch {
    setChip('chip-pipeline', 'error');
    setChip('chip-gateway',  'error');
    setChip('chip-ollama',   'error');
    if (appState !== 'listening' && appState !== 'processing') {
      setMajelState('error', 'offline');
    }
  }
}

// ── Response text ─────────────────────────────────────────────
function appendResponse(text) {
  const panel  = document.getElementById('response-panel');
  const cursor = document.getElementById('cursor');

  const line = document.createElement('div');
  line.className = 'response-line';
  line.textContent = '';
  panel.insertBefore(line, cursor);
  panel.scrollTop = panel.scrollHeight;

  let i = 0;
  const interval = setInterval(() => {
    line.textContent += text[i];
    i++;
    panel.scrollTop = panel.scrollHeight;
    if (i >= text.length) clearInterval(interval);
  }, 18);
}

function clearResponse() {
  const panel  = document.getElementById('response-panel');
  const cursor = document.getElementById('cursor');
  panel.querySelectorAll('.response-line').forEach(el => el.remove());
  panel.appendChild(cursor);
}

// ── PTT button ────────────────────────────────────────────────
let mediaRecorder = null;
let audioChunks   = [];
let pttCancelled  = false;

function initPTT() {
  const btn = document.getElementById('btn-ptt');
  btn.addEventListener('pointerdown', onPTTPress);
  btn.addEventListener('pointerup',   onPTTRelease);
  btn.addEventListener('pointercancel', onPTTRelease);
}

async function onPTTPress() {
  if (appState !== 'idle') return;
  pttCancelled = false;
  setMajelState('listening', 'listening');
  document.getElementById('btn-ptt').classList.add('listening');

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (pttCancelled) {
      stream.getTracks().forEach(t => t.stop());
      setMajelState('idle', 'ready');
      document.getElementById('btn-ptt').classList.remove('listening');
      return;
    }
    pttCancelled = false;
    audioChunks  = [];
    mediaRecorder = new MediaRecorder(stream);
    mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
    mediaRecorder.start();
  } catch (err) {
    console.error('[PAI] mic error:', err);
    setMajelState('idle', 'ready');
    document.getElementById('btn-ptt').classList.remove('listening');
  }
}

async function onPTTRelease() {
  pttCancelled = true;  // signal to in-flight press to abort
  if (!mediaRecorder || mediaRecorder.state === 'inactive') return;
  document.getElementById('btn-ptt').classList.remove('listening');

  mediaRecorder.stop();
  mediaRecorder.onstop = async () => {
    mediaRecorder.stream.getTracks().forEach(t => t.stop());
    const blob = new Blob(audioChunks, { type: 'audio/webm' });
    setMajelState('processing', 'thinking...');
    await sendAudioToGateway(blob);
  };
}

async function sendAudioToGateway(blob) {
  try {
    const formData = new FormData();
    formData.append('audio', blob, 'ptt.webm');

    const res = await fetch(`${GATEWAY_URL}/voice`, {
      method: 'POST',
      body: formData,
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) throw new Error(`Gateway ${res.status}`);

    const audioBlob = await res.blob();
    const url = URL.createObjectURL(audioBlob);
    const audio = new Audio(url);

    setMajelState('speaking', 'speaking');
    audio.play().catch(err => {
      console.error('[PAI] audio play failed:', err);
      URL.revokeObjectURL(url);
      setMajelState('idle', 'ready');
    });
    audio.onended = () => {
      URL.revokeObjectURL(url);
      setMajelState('idle', 'ready');
    };
  } catch (err) {
    console.error('[PAI] gateway error:', err);
    appendResponse('[gateway unreachable]');
    setMajelState('error', 'error');
    setTimeout(() => setMajelState('idle', 'ready'), 3000);
  }
}

// ── New Session ───────────────────────────────────────────────
function initNewSession() {
  document.getElementById('btn-new-session').addEventListener('click', () => {
    if (appState === 'listening' || appState === 'processing') return;
    clearResponse();
    setMajelState('idle', 'ready');
    appendResponse('New session started.');
  });
}

// ── Shutdown ──────────────────────────────────────────────────
let shutdownPending = false;
let shutdownTimer   = null;

function initShutdown() {
  document.getElementById('btn-shutdown').addEventListener('click', () => {
    if (!shutdownPending) {
      shutdownPending = true;
      const btn = document.getElementById('btn-shutdown');
      btn.classList.add('confirm-pending');
      btn.querySelector('.btn-label').textContent = 'CONFIRM?';

      shutdownTimer = setTimeout(() => {
        shutdownPending = false;
        btn.classList.remove('confirm-pending');
        btn.querySelector('.btn-label').textContent = 'SHUTDOWN';
      }, 2000);
    } else {
      clearTimeout(shutdownTimer);
      shutdownPending = false;
      setMajelState('error', 'shutting down');
      appendResponse('System shutting down...');
      fetch(`${LOCAL_URL}/shutdown`, { method: 'POST' }).catch(() => {});
    }
  });
}

// ── HA placeholder ─────────────────────────────────────────────
function initHA() {
  document.getElementById('btn-ha').addEventListener('click', () => {
    appendResponse('[HA Control — coming in Phase 3]');
  });
}

// ── Boot ──────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setMajelState('connecting', 'connecting...');
  setChip('chip-pipeline', 'unknown');
  setChip('chip-gateway',  'unknown');
  setChip('chip-ollama',   'unknown');

  updateClock();
  setInterval(updateClock, 1000);

  pollHealth();
  setInterval(pollHealth, HEALTH_INTERVAL_MS);

  initPTT();
  initNewSession();
  initShutdown();
  initHA();
});
