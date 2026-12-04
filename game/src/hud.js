// Heads-up display: resource bars with numbers, the discovery log, the
// objective strip, minimap, help / pause / end overlays and upgrade cards.
// Text is sized to stay readable when a screenshot is shrunk.

import { SCIENCE_TARGET, UPGRADES, WONDER_TARGET, formatClock, objectiveText } from './discoveries.js';

export const VIEW = { width: 1280, height: 720 };

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, alpha = 0.82) {
  roundRectPath(ctx, x, y, w, h, 14);
  ctx.fillStyle = `rgba(6, 12, 28, ${alpha})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function labelPill(ctx, x, y, text, color = '#eaf6ff', size = 17) {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width + 18;
  roundRectPath(ctx, x - w / 2, y - size * 0.78, w, size * 1.5, 9);
  ctx.fillStyle = 'rgba(4, 10, 24, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 220, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  ctx.textAlign = 'left';
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cy);
  return cy + lineHeight;
}

function resourceBar(ctx, x, y, w, label, value, cap, color, suffix = '') {
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#cfe9ff';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(`${Math.ceil(value)}${suffix}`, x + w, y);
  ctx.textAlign = 'left';
  roundRectPath(ctx, x, y + 11, w, 10, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const frac = Math.max(0, Math.min(1, value / cap));
  if (frac > 0.01) {
    roundRectPath(ctx, x, y + 11, Math.max(10, w * frac), 10, 5);
    ctx.fillStyle = frac < 0.22 ? '#ff6b5e' : color;
    ctx.fill();
  }
}

export function drawResourcePanel(ctx, state) {
  const x = 16; const y = 84; const w = 238;
  panel(ctx, x, y, w, 330);
  ctx.fillStyle = '#9fdcff';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('SURVEY SHIP VELA', x + 16, y + 24);
  const res = state.resources;
  resourceBar(ctx, x + 16, y + 56, w - 32, 'FUEL', res.fuel, state.caps.fuel, '#ffb84d');
  resourceBar(ctx, x + 16, y + 104, w - 32, 'OXYGEN', res.oxygen, state.caps.oxygen, '#6ee7c8');
  resourceBar(ctx, x + 16, y + 152, w - 32, 'HULL', res.hull, state.caps.hull, '#ff8fa3');
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`◆ Minerals  ${Math.floor(res.minerals)}`, x + 16, y + 206);
  ctx.fillStyle = '#b8f1ff';
  ctx.fillText(`✦ Science  ${Math.floor(res.science)} / ${SCIENCE_TARGET}`, x + 16, y + 234);
  ctx.fillStyle = '#e3c2ff';
  ctx.fillText(`◎ Wonders  ${state.wonders} / ${WONDER_TARGET}`, x + 16, y + 262);
  ctx.fillStyle = '#cfe9ff';
  ctx.font = '600 15px system-ui, sans-serif';
  const speed = Math.round(Math.hypot(state.ship.vx, state.ship.vy));
  ctx.fillText(state.mode === 'surface'
    ? `Rover on ${state.surfacePlanet.name}`
    : `Velocity ${speed} m/s · scan ${state.scanRange}m`, x + 16, y + 292);
  if (state.upgradesOwned.length) {
    ctx.fillStyle = '#8fd0a8';
    ctx.font = '600 13px system-ui, sans-serif';
    wrapText(ctx, `Upgrades: ${state.upgradesOwned.join(' · ')}`, x + 16, y + 314, w - 32, 16);
  }
}

export function drawDiscoveryLog(ctx, state) {
  const w = 318; const x = VIEW.width - w - 16; const y = 84; const h = 330;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#9fdcff';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('DISCOVERY LOG', x + 16, y + 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#cfe9ff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(`${state.log.length} finds`, x + w - 16, y + 24);
  ctx.textAlign = 'left';
  const colors = {
    wonder: '#e3c2ff', planet: '#b8f1ff', site: '#ffe9a8',
    sample: '#b8ffc8', upgrade: '#8fd0a8', warn: '#ff9a8a', info: '#cfe9ff',
  };
  const recent = state.log.slice(-6);
  let cy = y + 54;
  ctx.font = '600 14.5px system-ui, sans-serif';
  for (const entry of recent) {
    ctx.fillStyle = colors[entry.kind] || '#eaf6ff';
    ctx.fillText('•', x + 14, cy);
    ctx.fillStyle = '#eef7ff';
    cy = wrapText(ctx, entry.text, x + 30, cy, w - 46, 19) + 7;
    if (cy > y + h - 24) break;
  }
}

export function drawTopBar(ctx, state) {
  panel(ctx, 16, 14, VIEW.width - 32, 56, 0.78);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText('VELA DRIFT', 34, 38);
  ctx.fillStyle = '#9fdcff';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Chart of the Hollow Stars', 34, 60);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(objectiveText(state), VIEW.width / 2 + 60, 43);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#cfe9ff';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(`Sol ${state.sol} · ${formatClock(state.elapsed)}`, VIEW.width - 34, 43);
  ctx.textAlign = 'left';
}

export function drawBottomBar(ctx, state) {
  panel(ctx, 16, VIEW.height - 58, VIEW.width - 32, 44, 0.78);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#d9efff';
  ctx.font = '600 15.5px system-ui, sans-serif';
  const text = state.mode === 'surface'
    ? 'WASD / arrows drive rover   ·   drive over samples & sites   ·   E lift off at the lander   ·   watch oxygen   ·   C chart   P pause   H help   R restart'
    : 'Mouse aim · W thrust · S brake · A/D strafe · Space/click scan · click planet = course · E land · F dock · C chart · P pause · H help · M mute · R restart';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.width / 2, VIEW.height - 36);
  ctx.textAlign = 'left';
  if (state.prompt) {
    labelPill(ctx, VIEW.width / 2, VIEW.height - 92, state.prompt, '#ffe9a8', 18);
  }
}

export function drawMinimap(ctx, state) {
  const w = 238; const h = 162; const x = 16; const y = VIEW.height - 58 - h - 14;
  panel(ctx, x, y, w, h, 0.8);
  ctx.fillStyle = '#9fdcff';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAR MAP', x + 12, y + 16);
  const sx = (wx) => x + 12 + (wx / state.galaxyWidth) * (w - 24);
  const sy = (wy) => y + 28 + (wy / state.galaxyHeight) * (h - 40);
  for (const planet of state.galaxy.planets) {
    ctx.beginPath();
    ctx.arc(sx(planet.x), sy(planet.y), planet.discovered ? 4.5 : 2.5, 0, Math.PI * 2);
    ctx.fillStyle = planet.discovered ? planet.palette[0] : 'rgba(200,225,255,0.35)';
    ctx.fill();
    if (planet.wonderCharted) {
      ctx.strokeStyle = '#e3c2ff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(sx(state.galaxy.home.x), sy(state.galaxy.home.y), 5, 0, Math.PI * 2);
  ctx.fill();
  if (state.course) {
    ctx.strokeStyle = 'rgba(255,233,168,0.8)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(sx(state.ship.x), sy(state.ship.y));
    ctx.lineTo(sx(state.course.x), sy(state.course.y));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const px = sx(state.ship.x); const py = sy(state.ship.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.ship.angle);
  ctx.beginPath();
  ctx.moveTo(8, 0); ctx.lineTo(-6, -5); ctx.lineTo(-6, 5); ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

export function drawUpgradeChoice(ctx, state) {
  if (!state.pendingUpgrade) return;
  ctx.fillStyle = 'rgba(2, 6, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 720; const h = 300;
  const x = (VIEW.width - w) / 2; const y = 205;
  panel(ctx, x, y, w, h, 0.94);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e3c2ff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('✦ DISCOVERY MILESTONE ✦', VIEW.width / 2, y + 44);
  ctx.fillStyle = '#d9efff';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('The chart grows. Choose one upgrade for the Vela — press 1, 2 or 3.', VIEW.width / 2, y + 80);
  UPGRADES.forEach((upgrade, i) => {
    const cw = 208; const cx = x + 28 + i * (cw + 20); const cy = y + 112;
    roundRectPath(ctx, cx, cy, cw, 150, 14);
    ctx.fillStyle = 'rgba(23, 48, 92, 0.9)';
    ctx.fill();
    ctx.strokeStyle = ['#ffb84d', '#7fd4ff', '#ff8fa3'][i];
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = ['#ffb84d', '#7fd4ff', '#ff8fa3'][i];
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillText(upgrade.key, cx + cw / 2, cy + 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(upgrade.name, cx + cw / 2, cy + 76);
    ctx.fillStyle = '#cfe9ff';
    ctx.font = '600 16px system-ui, sans-serif';
    const lines = upgrade.blurb.split(', ');
    lines.forEach((line, li) => ctx.fillText(line, cx + cw / 2, cy + 108 + li * 22));
  });
  ctx.textAlign = 'left';
}

export function drawHelpOverlay(ctx, state) {
  if (!state.showHelp && !state.showTitle) return;
  const w = 720; const h = state.showHelp ? 470 : 392;
  const x = (VIEW.width - w) / 2;
  const y = VIEW.height - h - 66;
  panel(ctx, x, y, w, h, 0.93);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText('VELA DRIFT', VIEW.width / 2, y + 52);
  ctx.fillStyle = '#9fdcff';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('Chart of the Hollow Stars — a survey voyage in one sitting', VIEW.width / 2, y + 88);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  wrapText(ctx, objectiveText(state), x + 78, y + 126, w - 156, 23);
  ctx.fillStyle = '#eef7ff';
  ctx.font = '600 16.5px system-ui, sans-serif';
  const lines = [
    'Mouse aims · W thrusts (drift is real) · S brakes · A/D strafe',
    'Space or click: scan pulse reveals planets, sites and wonders',
    'Click a planet to lay a course line, then fly it — mind your fuel',
    'E near a planet lands the rover; drive over samples and sites',
    'F docks at stations: minerals buy fuel, oxygen and repairs',
    'Discoveries earn upgrades (1/2/3). C chart · P pause · M mute · R restart',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 78, y + 176 + i * 30));
  if (state.showHelp) {
    ctx.fillStyle = '#ffb3a0';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('You lose if the hull breaks, surface oxygen empties, or you drift stranded.', x + 78, y + 176 + lines.length * 30 + 12);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fd0a8';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(state.showTitle ? 'Press any key or click to begin the voyage' : 'Press H to close', VIEW.width / 2, y + h - 34);
  ctx.textAlign = 'left';
}

export function drawEndOverlay(ctx, state) {
  if (state.mode !== 'won' && state.mode !== 'over') return;
  ctx.fillStyle = 'rgba(2, 6, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 760; const h = 340;
  const x = (VIEW.width - w) / 2; const y = (VIEW.height - h) / 2 - 10;
  panel(ctx, x, y, w, h, 0.95);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = state.mode === 'won' ? '#b8ffc8' : '#ff9a8a';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText(state.mode === 'won' ? '✦ CHART DELIVERED ✦' : 'THE VELA GOES QUIET', VIEW.width / 2, y + 62);
  ctx.fillStyle = '#eef7ff';
  ctx.font = '600 19px system-ui, sans-serif';
  const wrapWidth = w - 160;
  ctx.textAlign = 'left';
  const reasonLines = Math.ceil(ctx.measureText(state.endReason).width / wrapWidth);
  wrapText(ctx, state.endReason, x + 80, y + 116, wrapWidth, 26);
  ctx.textAlign = 'center';
  void reasonLines;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(
    `${state.wonders} wonders · ${Math.floor(state.resources.science)} science · ` +
    `${state.samples} samples · Sol ${state.sol}`,
    VIEW.width / 2, y + 196,
  );
  ctx.fillStyle = '#cfe9ff';
  ctx.font = '600 17px system-ui, sans-serif';
  const charted = state.galaxy.planets.filter((p) => p.wonderCharted).map((p) => p.name);
  ctx.fillText(charted.length ? `Wonders charted: ${charted.join(', ')}` : 'No wonders charted this voyage.', VIEW.width / 2, y + 234);
  ctx.fillStyle = '#8fd0a8';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText('Press R to sail a fresh chart', VIEW.width / 2, y + h - 40);
  ctx.textAlign = 'left';
}

export function drawPaused(ctx, state) {
  if (!state.paused) return;
  labelPill(ctx, VIEW.width / 2, 120, 'PAUSED — press P to resume', '#ffe9a8', 20);
}
