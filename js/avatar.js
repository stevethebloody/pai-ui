/**
 * PAI Avatar — humanoid wireframe silhouette with state-based animations.
 * States: idle | listening | processing | speaking | error
 */

const AVATAR_COLORS = {
  idle:       '#00B4D8',
  listening:  '#FF9500',
  processing: '#FFFFFF',
  speaking:   '#FF9500',
  error:      '#FF4E00',
};

const AVATAR_SVG = `
<svg id="avatar-svg" viewBox="0 0 200 280" xmlns="http://www.w3.org/2000/svg"
     width="200" height="280" style="overflow: visible;">
  <defs>
    <filter id="glow">
      <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
      <feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>

  <!-- Outer pulse ring -->
  <circle class="avatar-ring ring-outer" cx="100" cy="90" r="72"
          fill="none" stroke-width="1" opacity="0.3"/>

  <!-- Inner pulse ring -->
  <circle class="avatar-ring ring-inner" cx="100" cy="90" r="58"
          fill="none" stroke-width="0.5" opacity="0.5"/>

  <!-- Head outline -->
  <ellipse class="avatar-shape" cx="100" cy="70" rx="38" ry="44"
           fill="none" stroke-width="1.5" filter="url(#glow)"/>

  <!-- Neck -->
  <line class="avatar-shape" x1="88" y1="112" x2="85" y2="128"
        stroke-width="1.5"/>
  <line class="avatar-shape" x1="112" y1="112" x2="115" y2="128"
        stroke-width="1.5"/>

  <!-- Shoulders -->
  <path class="avatar-shape" d="M 60 145 Q 85 128 100 130 Q 115 128 140 145"
        fill="none" stroke-width="1.5"/>

  <!-- Torso sides -->
  <line class="avatar-shape" x1="60" y1="145" x2="55" y2="210" stroke-width="1.2"/>
  <line class="avatar-shape" x1="140" y1="145" x2="145" y2="210" stroke-width="1.2"/>

  <!-- Torso bottom -->
  <line class="avatar-shape" x1="55" y1="210" x2="145" y2="210" stroke-width="1.2"/>

  <!-- Center chest line -->
  <line class="avatar-shape" x1="100" y1="130" x2="100" y2="210"
        stroke-width="0.8" opacity="0.5"/>

  <!-- Chest cross lines -->
  <line class="avatar-shape" x1="60" y1="165" x2="140" y2="165"
        stroke-width="0.6" opacity="0.4"/>

  <!-- Eye sockets - left -->
  <ellipse class="avatar-shape eye" cx="85" cy="62" rx="9" ry="7"
           fill="none" stroke-width="1.2"/>
  <!-- Eye inner glow - left -->
  <circle class="avatar-eye-glow" cx="85" cy="62" r="3" opacity="0.7"/>

  <!-- Eye sockets - right -->
  <ellipse class="avatar-shape eye" cx="115" cy="62" rx="9" ry="7"
           fill="none" stroke-width="1.2"/>
  <!-- Eye inner glow - right -->
  <circle class="avatar-eye-glow" cx="115" cy="62" r="3" opacity="0.7"/>

  <!-- Brow lines -->
  <line class="avatar-shape" x1="77" y1="52" x2="93" y2="50"
        stroke-width="1" opacity="0.6"/>
  <line class="avatar-shape" x1="107" y1="50" x2="123" y2="52"
        stroke-width="1" opacity="0.6"/>

  <!-- Nose bridge -->
  <path class="avatar-shape" d="M 100 68 L 96 80 L 104 80"
        fill="none" stroke-width="0.8" opacity="0.5"/>

  <!-- Mouth line -->
  <path class="avatar-shape mouth" d="M 88 90 Q 100 96 112 90"
        fill="none" stroke-width="1.2"/>

  <!-- Scan line (animated) -->
  <rect class="scan-line" x="62" y="10" width="76" height="1"
        opacity="0.6"/>
</svg>`;

const AVATAR_STYLE = `
<style id="avatar-styles">
  .avatar-shape  { stroke: var(--avatar-color, #00B4D8); transition: stroke 0.4s; }
  .avatar-ring   { stroke: var(--avatar-color, #00B4D8); transition: stroke 0.4s; }
  .avatar-eye-glow { fill: var(--avatar-color, #00B4D8); transition: fill 0.4s; }
  .scan-line     { fill: var(--avatar-color, #00B4D8); }

  @keyframes ring-breathe {
    0%, 100% { r: 72; opacity: 0.2; }
    50%       { r: 78; opacity: 0.4; }
  }
  @keyframes ring-breathe-inner {
    0%, 100% { r: 58; opacity: 0.4; }
    50%       { r: 63; opacity: 0.6; }
  }

  @keyframes ring-listen {
    0%   { r: 68; opacity: 0.5; }
    100% { r: 90; opacity: 0; }
  }

  @keyframes ring-spin {
    from { transform-origin: 100px 90px; transform: rotate(0deg); stroke-dashoffset: 0; }
    to   { transform-origin: 100px 90px; transform: rotate(360deg); stroke-dashoffset: -50; }
  }

  @keyframes mouth-speak {
    0%, 100% { transform: scaleY(1); transform-origin: 100px 92px; }
    50%       { transform: scaleY(1.8); transform-origin: 100px 92px; }
  }

  @keyframes scan-drop {
    0%   { transform: translateY(0px);   opacity: 0.7; }
    80%  { transform: translateY(120px); opacity: 0.3; }
    100% { transform: translateY(130px); opacity: 0; }
  }

  @keyframes eye-pulse {
    0%, 100% { opacity: 0.6; r: 3; }
    50%       { opacity: 1; r: 5; }
  }

  #avatar-svg.idle .ring-outer       { animation: ring-breathe 3s ease-in-out infinite; }
  #avatar-svg.idle .ring-inner       { animation: ring-breathe-inner 3s ease-in-out infinite; }
  #avatar-svg.idle .avatar-eye-glow  { animation: eye-pulse 3s ease-in-out infinite; }
  #avatar-svg.idle .scan-line        { animation: scan-drop 4s linear infinite; }

  #avatar-svg.listening .ring-outer  { animation: ring-listen 0.7s ease-out infinite; }
  #avatar-svg.listening .ring-inner  { animation: ring-listen 0.7s ease-out infinite 0.2s; }
  #avatar-svg.listening .avatar-eye-glow { animation: eye-pulse 0.5s ease-in-out infinite; }

  #avatar-svg.processing .ring-outer { animation: ring-spin 2s linear infinite; stroke-dasharray: 30 20; }
  #avatar-svg.processing .ring-inner { animation: ring-spin 1.5s linear infinite reverse; stroke-dasharray: 20 15; }

  #avatar-svg.speaking .mouth        { animation: mouth-speak 0.3s ease-in-out infinite; }
  #avatar-svg.speaking .ring-outer   { animation: ring-breathe 0.8s ease-in-out infinite; }

  #avatar-svg.error .avatar-shape    { animation: flicker 0.15s linear infinite; }
  @keyframes flicker {
    0%, 100% { opacity: 1; } 50% { opacity: 0.3; }
  }
</style>`;

function initAvatar() {
  document.head.insertAdjacentHTML('beforeend', AVATAR_STYLE);
  const panel = document.getElementById('avatar-panel');
  if (!panel) return;
  panel.insertAdjacentHTML('beforeend', AVATAR_SVG);
}

function setAvatarState(state) {
  const svg = document.getElementById('avatar-svg');
  if (!svg) return;
  const color = AVATAR_COLORS[state] || AVATAR_COLORS.idle;
  svg.style.setProperty('--avatar-color', color);
  svg.className.baseVal = state;
}

document.addEventListener('DOMContentLoaded', initAvatar);
