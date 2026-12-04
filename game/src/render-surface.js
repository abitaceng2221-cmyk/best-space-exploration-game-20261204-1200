// Surface renderer: the rover expedition. Terrain tinted by the planet,
// craters, rocks, glowing sample crystals, named sites, the lander and a
// headlight cone cutting the alien dusk.

import { mulberry32 } from './galaxy.js';
import { VIEW, labelPill } from './hud.js';

function toScreen(state, x, y) {
  return { x: x - state.camera.x, y: y - state.camera.y };
}

function visible(sx, sy, margin = 200) {
  return sx > -margin && sy > -margin && sx < VIEW.width + margin && sy < VIEW.height + margin;
}

export function drawSurfaceScene(ctx, state) {
  const planet = state.surfacePlanet;
  const surface = state.surface;
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, planet.ground[0]);
  sky.addColorStop(1, planet.ground[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Low alien sun: a warm wash from the upper left lifts the terrain.
  const sunlight = ctx.createRadialGradient(340, 60, 40, 340, 60, 980);
  sunlight.addColorStop(0, 'rgba(255, 226, 170, 0.20)');
  sunlight.addColorStop(1, 'rgba(255, 226, 170, 0)');
  ctx.fillStyle = sunlight;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Broad terrain patches so the ground has geography, not just noise.
  const patchRand = mulberry32(planet.seed ^ 0x51ab);
  for (let i = 0; i < 26; i++) {
    const px = patchRand() * surface.width;
    const py = patchRand() * surface.height;
    const pr = 130 + patchRand() * 300;
    const s = toScreen(state, px, py);
    if (!visible(s.x, s.y, pr)) continue;
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, pr);
    const tint = patchRand() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.16)';
    g.addColorStop(0, tint);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant ridge silhouettes along the horizon edges of the landing zone.
  drawRidges(ctx, state, planet);

  for (const crater of surface.craters) {
    const s = toScreen(state, crater.x, crater.y);
    if (!visible(s.x, s.y, crater.r + 40)) continue;
    const g = ctx.createRadialGradient(s.x, s.y, crater.r * 0.2, s.x, s.y, crater.r);
    g.addColorStop(0, 'rgba(0,0,0,0.42)');
    g.addColorStop(0.8, 'rgba(0,0,0,0.18)');
    g.addColorStop(1, 'rgba(255,255,255,0.10)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, crater.r, crater.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, crater.r, crater.r * 0.72, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }

  for (const rock of surface.rocks) {
    const s = toScreen(state, rock.x, rock.y);
    if (!visible(s.x, s.y, 60)) continue;
    drawSurfaceRock(ctx, rock, s.x, s.y);
  }

  // Rover tracks fade behind the wheels.
  for (const track of state.rover.tracks) {
    const s = toScreen(state, track.x, track.y);
    if (!visible(s.x, s.y, 30)) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(track.angle);
    ctx.globalAlpha = Math.min(0.4, track.life / 30);
    ctx.fillStyle = '#000000';
    ctx.fillRect(-4, -15, 8, 6);
    ctx.fillRect(-4, 9, 8, 6);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  for (const sample of surface.samples) {
    if (sample.taken) continue;
    const s = toScreen(state, sample.x, sample.y);
    if (!visible(s.x, s.y, 80)) continue;
    drawSampleCrystal(ctx, state, sample, s.x, s.y, planet.accent);
  }

  for (const site of surface.sites) {
    const s = toScreen(state, site.x, site.y);
    if (!visible(s.x, s.y, 160)) continue;
    drawSite(ctx, state, site, s.x, s.y, planet);
    labelPill(
      ctx, s.x, s.y - site.r - 26,
      site.found ? `${site.kind} ✓` : site.kind,
      site.found ? '#8fd0a8' : '#ffe9a8', 15,
    );
  }

  const lander = toScreen(state, state.lander.x, state.lander.y);
  drawLander(ctx, state, lander.x, lander.y);
  labelPill(ctx, lander.x, lander.y - 84, 'lander — E to lift off', '#b8f1ff', 15);

  const rover = toScreen(state, state.rover.x, state.rover.y);
  drawRover(ctx, state, rover.x, rover.y);
  labelPill(ctx, rover.x, rover.y - 56, 'ROVER', '#ffffff', 14);

  // Alien dusk vignette; the rover headlight is drawn inside drawRover.
  const vignette = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,12,0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  labelPill(ctx, VIEW.width / 2, 96, `${planet.name} surface — ${planet.kind}`, planet.accent, 18);
}

function drawRidges(ctx, state, planet) {
  const rand = mulberry32(planet.seed ^ 0x77c3);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  for (let layer = 0; layer < 2; layer++) {
    const baseY = 120 + layer * 46 - (state.camera.y * (0.12 + layer * 0.08)) % 60;
    ctx.beginPath();
    ctx.moveTo(0, baseY + 60);
    for (let x = 0; x <= VIEW.width; x += 80) {
      const peak = baseY - rand() * (46 - layer * 14);
      ctx.lineTo(x, peak);
      ctx.lineTo(x + 40, baseY + 18);
    }
    ctx.lineTo(VIEW.width, baseY + 60);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSurfaceRock(ctx, rock, sx, sy) {
  const rand = mulberry32(rock.seed);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const rr = rock.r * (0.7 + rand() * 0.45);
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr * 0.78;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -rock.r, 0, rock.r);
  g.addColorStop(0, 'rgba(255,255,255,0.35)');
  g.addColorStop(0.5, 'rgba(120,110,100,0.9)');
  g.addColorStop(1, 'rgba(30,26,24,0.95)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

function drawSampleCrystal(ctx, state, sample, sx, sy, accent) {
  const bob = Math.sin(state.elapsed * 3 + sample.seed % 7) * 3;
  const glow = ctx.createRadialGradient(sx, sy + bob, 0, sx, sy + bob, 42);
  glow.addColorStop(0, `${accent}66`);
  glow.addColorStop(1, `${accent}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy + bob, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(sx, sy + bob);
  for (const [dx, h, tilt] of [[-9, 22, -0.35], [0, 34, 0], [9, 25, 0.35]]) {
    ctx.save();
    ctx.translate(dx, 8);
    ctx.rotate(tilt);
    const g = ctx.createLinearGradient(0, -h, 0, 0);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, accent);
    g.addColorStop(1, 'rgba(20,60,80,0.9)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(6, 0);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  labelPill(ctx, sx, sy + 34, 'sample', accent, 12.5);
}

function drawSite(ctx, state, site, sx, sy, planet) {
  const r = site.r;
  // Survey ring marks the site as worth reaching.
  ctx.strokeStyle = site.found ? 'rgba(143,208,168,0.7)' : 'rgba(255,233,168,0.85)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 6]);
  ctx.lineDashOffset = -state.elapsed * 22;
  ctx.beginPath();
  ctx.ellipse(sx, sy + r * 0.4, r * 1.5, r * 0.62, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const rand = mulberry32(site.seed);
  if (site.kind === 'crystal spire') {
    for (let i = 0; i < 5; i++) {
      const dx = (rand() - 0.5) * r * 1.6;
      const h = r * (0.9 + rand() * 1.3);
      const g = ctx.createLinearGradient(sx + dx, sy - h, sx + dx, sy + r * 0.4);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, planet.accent);
      g.addColorStop(1, planet.palette[2]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx + dx, sy - h);
      ctx.lineTo(sx + dx + r * 0.28, sy + r * 0.45);
      ctx.lineTo(sx + dx - r * 0.28, sy + r * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  } else if (site.kind === 'ancient ruin') {
    ctx.fillStyle = '#c9b797';
    for (let i = 0; i < 4; i++) {
      const px = sx - r + i * (r * 0.62);
      const h = r * (0.8 + rand() * 0.9);
      ctx.fillRect(px, sy + r * 0.4 - h, r * 0.3, h);
      ctx.fillRect(px - 3, sy + r * 0.4 - h - 7, r * 0.3 + 6, 8);
    }
    ctx.fillRect(sx - r - 4, sy - r * 1.25, r * 2.1, 10);
    ctx.fillStyle = 'rgba(255,233,168,0.9)';
    ctx.beginPath();
    ctx.arc(sx, sy - r * 0.35, 6 + Math.sin(state.elapsed * 3) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'geyser field') {
    for (let i = 0; i < 4; i++) {
      const px = sx + (rand() - 0.5) * r * 1.8;
      const phase = (state.elapsed * 0.7 + rand()) % 1;
      const h = r * 2.1 * Math.sin(phase * Math.PI);
      const g = ctx.createLinearGradient(px, sy - h, px, sy + r * 0.4);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(190,240,255,0.85)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(px, sy + r * 0.4 - h / 2, 7 + phase * 9, Math.max(4, h / 2), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(px, sy + r * 0.42, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.kind === 'fossil bed') {
    ctx.strokeStyle = '#efe6d0';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const px = sx - r + i * (r * 0.5);
      ctx.beginPath();
      ctx.arc(px, sy + r * 0.45, r * 0.62, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(sx - r * 1.2, sy + r * 0.45);
    ctx.lineTo(sx + r * 1.25, sy + r * 0.45);
    ctx.stroke();
    ctx.fillStyle = '#efe6d0';
    ctx.beginPath();
    ctx.ellipse(sx + r * 1.45, sy + r * 0.3, r * 0.42, r * 0.3, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'ice spring') {
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r * 1.5);
    g.addColorStop(0, '#eafcff');
    g.addColorStop(0.55, '#7fd4ff');
    g.addColorStop(1, 'rgba(28,111,184,0.15)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(sx, sy + r * 0.25, r * 1.5, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(sx, sy + r * 0.25, r * (0.4 + i * 0.35), r * (0.18 + i * 0.16), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Signal wreck: a tilted hull with a blinking beacon.
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.28);
    ctx.fillStyle = '#8a97a8';
    ctx.beginPath();
    ctx.moveTo(-r * 1.3, r * 0.4);
    ctx.lineTo(r * 0.9, r * 0.4);
    ctx.lineTo(r * 1.35, -r * 0.15);
    ctx.lineTo(-r * 0.7, -r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e07b39';
    ctx.fillRect(-r * 0.5, -r * 0.42, r * 0.8, r * 0.22);
    ctx.strokeStyle = '#d9efff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(r * 0.6, -r * 0.3);
    ctx.lineTo(r * 0.95, -r * 1.25);
    ctx.stroke();
    ctx.restore();
    if (Math.sin(state.elapsed * 5) > 0) {
      ctx.fillStyle = '#ff6b5e';
      ctx.beginPath();
      ctx.arc(sx + r * 0.95, sy - r * 1.3, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLander(ctx, state, sx, sy) {
  // Landing pad glow.
  const g = ctx.createRadialGradient(sx, sy + 26, 4, sx, sy + 26, 96);
  g.addColorStop(0, 'rgba(184,241,255,0.35)');
  g.addColorStop(1, 'rgba(184,241,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 26, 96, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d9efff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const dx of [-38, 38]) {
    ctx.beginPath();
    ctx.moveTo(sx + dx * 0.4, sy + 6);
    ctx.lineTo(sx + dx, sy + 40);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx + dx - 14, sy + 42);
    ctx.lineTo(sx + dx + 14, sy + 42);
    ctx.stroke();
  }
  const body = ctx.createLinearGradient(sx, sy - 52, sx, sy + 18);
  body.addColorStop(0, '#f2f7ff');
  body.addColorStop(0.55, '#a9bcd6');
  body.addColorStop(1, '#5d7599');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(sx - 34, sy + 14);
  ctx.lineTo(sx - 24, sy - 34);
  ctx.quadraticCurveTo(sx, sy - 58, sx + 24, sy - 34);
  ctx.lineTo(sx + 34, sy + 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,70,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#173d5c';
  ctx.beginPath();
  ctx.arc(sx, sy - 22, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bff1ff';
  ctx.beginPath();
  ctx.arc(sx - 4, sy - 26, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e07b39';
  ctx.fillRect(sx - 30, sy + 2, 60, 8);
  if (Math.sin(state.elapsed * 4) > 0) {
    ctx.fillStyle = '#8fd0a8';
    ctx.beginPath();
    ctx.arc(sx, sy - 56, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRover(ctx, state, sx, sy) {
  const rover = state.rover;
  // Headlight cone.
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rover.angle);
  const beam = ctx.createLinearGradient(16, 0, 230, 0);
  beam.addColorStop(0, 'rgba(255,246,200,0.34)');
  beam.addColorStop(1, 'rgba(255,246,200,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(16, -6);
  ctx.lineTo(230, -64);
  ctx.lineTo(230, 64);
  ctx.lineTo(16, 6);
  ctx.closePath();
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#1c2432';
  for (const [wx, wy] of [[-16, -17], [14, -17], [-16, 17], [14, 17]]) {
    ctx.beginPath();
    ctx.arc(wx, wy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a97a8';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#d9efff';
    ctx.beginPath();
    ctx.arc(wx, wy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c2432';
  }
  // Chassis + sample crate + mast camera.
  const body = ctx.createLinearGradient(0, -16, 0, 16);
  body.addColorStop(0, '#ffe9a8');
  body.addColorStop(0.55, '#e0a83e');
  body.addColorStop(1, '#8a6428');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(-24, -15, 48, 30, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,10,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#2b4a7a';
  ctx.fillRect(-20, -11, 17, 22);
  ctx.fillStyle = '#b8f1ff';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('◆', -11.5, 1);
  ctx.strokeStyle = '#d9efff';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(20, -16);
  ctx.stroke();
  ctx.fillStyle = '#173d5c';
  ctx.beginPath();
  ctx.roundRect(14, -24, 16, 11, 3);
  ctx.fill();
  ctx.fillStyle = '#ff6b5e';
  ctx.beginPath();
  ctx.arc(26, -18.5, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
