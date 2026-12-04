// Space renderer: parallax starfield, nebulae, shaded planets with rings
// and bands, stations, asteroid fields, scan pulses, course lines and the
// ship with its engine flame. All art is drawn with canvas paths/gradients.

import { mulberry32 } from './galaxy.js';
import { VIEW, labelPill } from './hud.js';

function worldToScreen(state, x, y) {
  return { x: x - state.camera.x, y: y - state.camera.y };
}

function onScreen(sx, sy, margin = 260) {
  return sx > -margin && sy > -margin && sx < VIEW.width + margin && sy < VIEW.height + margin;
}

export function drawDeepSpace(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#070b24');
  grad.addColorStop(0.55, '#04060f');
  grad.addColorStop(1, '#0a0618');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Nebulae drift slower than the world, so depth reads at a glance.
  for (const nebula of state.galaxy.nebulae) {
    const sx = nebula.x - state.camera.x * 0.55;
    const sy = nebula.y - state.camera.y * 0.55;
    const wrappedX = ((sx % 2600) + 2600) % 2600 - 600;
    const wrappedY = ((sy % 1800) + 1800) % 1800 - 500;
    const g = ctx.createRadialGradient(wrappedX, wrappedY, 0, wrappedX, wrappedY, nebula.r);
    g.addColorStop(0, `${nebula.color}55`);
    g.addColorStop(0.6, `${nebula.color}22`);
    g.addColorStop(1, `${nebula.color}00`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(wrappedX, wrappedY, nebula.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawStarLayer(ctx, state, 0.25, 90, 1.1, 0.5);
  drawStarLayer(ctx, state, 0.5, 70, 1.7, 0.8);
  drawStarLayer(ctx, state, 0.85, 46, 2.4, 1);
}

function drawStarLayer(ctx, state, parallax, count, size, alpha) {
  const rand = mulberry32(1234567 + Math.floor(parallax * 100));
  const tileW = 1600; const tileH = 1000;
  const ox = -((state.camera.x * parallax) % tileW);
  const oy = -((state.camera.y * parallax) % tileH);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({ x: rand() * tileW, y: rand() * tileH, tw: rand() * Math.PI * 2, warm: rand() < 0.25 });
  }
  for (let tx = -1; tx <= 1; tx++) {
    for (let ty = -1; ty <= 1; ty++) {
      for (const star of stars) {
        const sx = ox + tx * tileW + star.x;
        const sy = oy + ty * tileH + star.y;
        if (!onScreen(sx, sy, 10)) continue;
        const twinkle = 0.65 + 0.35 * Math.sin(state.elapsed * 2.2 + star.tw);
        ctx.globalAlpha = alpha * twinkle;
        ctx.fillStyle = star.warm ? '#ffe9c8' : '#dff2ff';
        ctx.beginPath();
        ctx.arc(sx, sy, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}

export function drawPlanet(ctx, state, planet, sx, sy, scale = 1) {
  const r = planet.r * scale;
  const rand = mulberry32(planet.seed);
  // Atmosphere halo.
  const halo = ctx.createRadialGradient(sx, sy, r * 0.8, sx, sy, r * 1.45);
  halo.addColorStop(0, `${planet.palette[0]}44`);
  halo.addColorStop(1, `${planet.palette[0]}00`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  if (planet.ring) drawRing(ctx, planet, sx, sy, r, false);

  // Lit sphere: highlight upper-left, terminator falling to deep shadow.
  const body = ctx.createRadialGradient(sx - r * 0.45, sy - r * 0.5, r * 0.15, sx, sy, r * 1.25);
  body.addColorStop(0, planet.palette[0]);
  body.addColorStop(0.55, planet.palette[1]);
  body.addColorStop(1, planet.palette[2]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  // Latitude bands, gently curved.
  for (let i = 0; i < planet.bands; i++) {
    const by = sy - r + ((i + 0.5) / planet.bands) * r * 2;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.ellipse(sx, by, r * 1.05, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Continents / cloud swirls / craters, seeded per planet.
  for (let i = 0; i < 16; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * r * 0.82;
    const px = sx + Math.cos(a) * d;
    const py = sy + Math.sin(a) * d;
    const pr = r * (0.06 + rand() * 0.17);
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.20)';
    ctx.beginPath();
    ctx.ellipse(px, py, pr, pr * 0.62, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Terminator shadow.
  const shade = ctx.createLinearGradient(sx - r, sy - r, sx + r, sy + r);
  shade.addColorStop(0.45, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,10,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  ctx.restore();

  // Rim light.
  ctx.strokeStyle = `${planet.accent}aa`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, r - 1, Math.PI * 0.7, Math.PI * 1.75);
  ctx.stroke();

  if (planet.ring) drawRing(ctx, planet, sx, sy, r, true);

  // A small moon on its orbit for scale and charm.
  const moonAngle = planet.spin + state.elapsed * 0.05;
  const moonDist = r * 1.9;
  const mx = sx + Math.cos(moonAngle) * moonDist;
  const my = sy + Math.sin(moonAngle) * moonDist * 0.42;
  ctx.strokeStyle = 'rgba(180,220,255,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(sx, sy, moonDist, moonDist * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  const moonGrad = ctx.createRadialGradient(mx - 3, my - 3, 1, mx, my, 11);
  moonGrad.addColorStop(0, '#f4f7ff');
  moonGrad.addColorStop(1, '#7c8aa5');
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(mx, my, 9, 0, Math.PI * 2);
  ctx.fill();
}

function drawRing(ctx, planet, sx, sy, r, front) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.32);
  for (let i = 0; i < 4; i++) {
    const rx = r * (1.35 + i * 0.22);
    ctx.strokeStyle = i % 2 ? `${planet.accent}88` : `${planet.palette[0]}66`;
    ctx.lineWidth = r * 0.09;
    ctx.beginPath();
    if (front) ctx.ellipse(0, 0, rx, rx * 0.34, 0, 0.08 * Math.PI, 0.92 * Math.PI);
    else ctx.ellipse(0, 0, rx, rx * 0.34, 0, 1.08 * Math.PI, 1.92 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStation(ctx, state, station, sx, sy) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(state.elapsed * 0.12 + station.id);
  ctx.strokeStyle = '#9fdcff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(159,220,255,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.fillStyle = '#d9efff';
    ctx.fillRect(Math.cos(a) * 30 - 5, Math.sin(a) * 30 - 5, 10, 10);
  }
  ctx.restore();
  const core = ctx.createRadialGradient(sx - 4, sy - 4, 2, sx, sy, 17);
  core.addColorStop(0, '#fff6d8');
  core.addColorStop(1, '#d9a441');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sx, sy, 15, 0, Math.PI * 2);
  ctx.fill();
  const blink = Math.sin(state.elapsed * 4 + station.id * 2) > 0;
  if (blink) {
    ctx.fillStyle = '#8fd0a8';
    ctx.beginPath();
    ctx.arc(sx, sy - 52, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawHomeBeacon(ctx, state, sx, sy) {
  const pulse = 60 + Math.sin(state.elapsed * 2) * 10;
  ctx.strokeStyle = 'rgba(255,233,168,0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(sx, sy, pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(-13, -13, 26, 26);
  ctx.fillStyle = '#8a6428';
  ctx.fillRect(-7, -7, 14, 14);
  ctx.restore();
  const beam = ctx.createLinearGradient(sx, sy - 150, sx, sy);
  beam.addColorStop(0, 'rgba(255,233,168,0)');
  beam.addColorStop(1, 'rgba(255,233,168,0.35)');
  ctx.fillStyle = beam;
  ctx.fillRect(sx - 4, sy - 150, 8, 150);
}

export function drawAsteroid(ctx, rock, sx, sy) {
  const rand = mulberry32(rock.seed);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rock.spin);
  ctx.beginPath();
  const points = 9;
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const rr = rock.r * (0.72 + rand() * 0.42);
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(-rock.r * 0.4, -rock.r * 0.4, 2, 0, 0, rock.r * 1.3);
  g.addColorStop(0, '#a89a8c');
  g.addColorStop(0.6, '#6e6257');
  g.addColorStop(1, '#38302a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,205,185,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc((rand() - 0.5) * rock.r, (rand() - 0.5) * rock.r, rock.r * (0.12 + rand() * 0.14), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawShip(ctx, state, sx, sy) {
  const ship = state.ship;
  // Drift vector: where inertia is taking you, drawn honestly.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 30) {
    ctx.strokeStyle = 'rgba(127,212,255,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + ship.vx * 0.55, sy + ship.vy * 0.55);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 34 + Math.sin(state.elapsed * 46) * 9 + Math.random() * 6;
    const flame = ctx.createLinearGradient(-18, 0, -18 - flicker, 0);
    flame.addColorStop(0, 'rgba(255,246,200,0.95)');
    flame.addColorStop(0.4, 'rgba(255,160,60,0.85)');
    flame.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-17, -8);
    ctx.lineTo(-18 - flicker, 0);
    ctx.lineTo(-17, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(127,212,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(-20, 0, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (ship.braking) {
    ctx.fillStyle = 'rgba(140,230,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(24, 0, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wings.
  ctx.fillStyle = '#2b4a7a';
  ctx.beginPath();
  ctx.moveTo(-4, -6); ctx.lineTo(-22, -26); ctx.lineTo(-26, -8); ctx.lineTo(-14, -4);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, 6); ctx.lineTo(-22, 26); ctx.lineTo(-26, 8); ctx.lineTo(-14, 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath(); ctx.arc(-21, -22, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-21, 22, 3.5, 0, Math.PI * 2); ctx.fill();
  // Hull.
  const hull = ctx.createLinearGradient(0, -14, 0, 14);
  hull.addColorStop(0, '#f2f7ff');
  hull.addColorStop(0.5, '#b9cbe4');
  hull.addColorStop(1, '#5d7599');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(14, -13, -8, -11);
  ctx.lineTo(-20, -6);
  ctx.lineTo(-20, 6);
  ctx.lineTo(-8, 11);
  ctx.quadraticCurveTo(14, 13, 30, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,70,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Canopy + stripe.
  ctx.fillStyle = '#173d5c';
  ctx.beginPath();
  ctx.ellipse(11, 0, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bff1ff';
  ctx.beginPath();
  ctx.ellipse(14, -2, 5, 2.6, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e07b39';
  ctx.fillRect(-16, -3, 12, 6);
  ctx.restore();
}

export function drawSpaceScene(ctx, state) {
  drawDeepSpace(ctx, state);
  const shipScreen = worldToScreen(state, state.ship.x, state.ship.y);

  // Course line to the plotted destination.
  if (state.course) {
    const target = worldToScreen(state, state.course.x, state.course.y);
    ctx.strokeStyle = 'rgba(255,233,168,0.85)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -state.elapsed * 40;
    ctx.beginPath();
    ctx.moveTo(shipScreen.x, shipScreen.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(target.x, target.y, 20 + Math.sin(state.elapsed * 3) * 4, 0, Math.PI * 2);
    ctx.stroke();
    const dist = Math.round(Math.hypot(state.course.x - state.ship.x, state.course.y - state.ship.y));
    if (onScreen(target.x, target.y, 80)) {
      labelPill(ctx, target.x, target.y - 44, `${state.course.name} · ${dist}m`, '#ffe9a8', 16);
    } else {
      drawEdgeArrow(ctx, shipScreen, target, state.course.name);
    }
  }

  const homeScreen = worldToScreen(state, state.galaxy.home.x, state.galaxy.home.y);
  if (onScreen(homeScreen.x, homeScreen.y)) {
    drawHomeBeacon(ctx, state, homeScreen.x, homeScreen.y);
    labelPill(ctx, homeScreen.x, homeScreen.y - 86, '⌂ Home Beacon', '#ffe9a8', 16);
  }

  for (const station of state.galaxy.stations) {
    const s = worldToScreen(state, station.x, station.y);
    if (!onScreen(s.x, s.y)) continue;
    drawStation(ctx, state, station, s.x, s.y);
    labelPill(ctx, s.x, s.y - 74, `⚓ ${station.name}`, '#b8f1ff', 16);
  }

  for (const planet of state.galaxy.planets) {
    const s = worldToScreen(state, planet.x, planet.y);
    if (!onScreen(s.x, s.y, planet.r * 2.4)) continue;
    drawPlanet(ctx, state, planet, s.x, s.y);
    if (planet.discovered) {
      const wonderMark = planet.wonderCharted ? ' ◎' : (planet.wonder ? ' ?' : '');
      labelPill(ctx, s.x, s.y - planet.r - 30, `${planet.name}${wonderMark}`, '#ffffff', 18);
      labelPill(ctx, s.x, s.y + planet.r + 28, planet.kind, planet.accent, 14);
    } else if (Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y) < state.scanRange + 500) {
      labelPill(ctx, s.x, s.y - planet.r - 28, 'unscanned world — Space to scan', '#9fb8d8', 14);
    }
  }

  for (const rock of state.galaxy.asteroids) {
    const s = worldToScreen(state, rock.x, rock.y);
    if (onScreen(s.x, s.y, 90)) drawAsteroid(ctx, rock, s.x, s.y);
  }

  // Scan pulses: expanding rings that fade as they reveal the dark.
  for (const pulse of state.pulses) {
    const s = worldToScreen(state, pulse.x, pulse.y);
    const frac = pulse.radius / state.scanRange;
    ctx.strokeStyle = `rgba(127, 240, 255, ${0.85 * (1 - frac)})`;
    ctx.lineWidth = 4 - frac * 2.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, pulse.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(127, 240, 255, ${0.3 * (1 - frac)})`;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(1, pulse.radius - 14), 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const p of state.particles) {
    const s = worldToScreen(state, p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawShip(ctx, state, shipScreen.x, shipScreen.y);
  labelPill(ctx, shipScreen.x, shipScreen.y - 52, 'VELA', '#ffffff', 14);
}

function drawEdgeArrow(ctx, from, target, name) {
  const angle = Math.atan2(target.y - from.y, target.x - from.x);
  const cx = Math.max(290, Math.min(VIEW.width - 370, from.x + Math.cos(angle) * 300));
  const cy = Math.max(110, Math.min(VIEW.height - 110, from.y + Math.sin(angle) * 240));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-12, -11); ctx.lineTo(-12, 11); ctx.closePath();
  ctx.fill();
  ctx.restore();
  labelPill(ctx, cx, cy - 30, name, '#ffe9a8', 15);
}

export function drawStarChart(ctx, state) {
  ctx.fillStyle = 'rgba(3, 7, 20, 0.97)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = 286; const y = 92; const w = VIEW.width - 286 - 352; const h = VIEW.height - 92 - 78;
  ctx.strokeStyle = 'rgba(127,212,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  // Chart grid.
  ctx.strokeStyle = 'rgba(127,212,255,0.12)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    ctx.beginPath(); ctx.moveTo(x + (w / 8) * i, y); ctx.lineTo(x + (w / 8) * i, y + h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + (h / 6) * i); ctx.lineTo(x + w, y + (h / 6) * i); ctx.stroke();
  }
  const sx = (wx) => x + (wx / state.galaxyWidth) * w;
  const sy = (wy) => y + (wy / state.galaxyHeight) * h;
  // Sailed routes between discovered worlds.
  const discovered = state.galaxy.planets.filter((p) => p.discovered);
  ctx.strokeStyle = 'rgba(127,212,255,0.35)';
  ctx.setLineDash([5, 6]);
  for (let i = 0; i < discovered.length; i++) {
    for (let j = i + 1; j < discovered.length; j++) {
      const a = discovered[i]; const b = discovered[j];
      if (Math.hypot(a.x - b.x, a.y - b.y) < 1900) {
        ctx.beginPath();
        ctx.moveTo(sx(a.x), sy(a.y));
        ctx.lineTo(sx(b.x), sy(b.y));
        ctx.stroke();
      }
    }
  }
  ctx.setLineDash([]);
  if (state.course) {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.moveTo(sx(state.ship.x), sy(state.ship.y));
    ctx.lineTo(sx(state.course.x), sy(state.course.y));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const planet of state.galaxy.planets) {
    const px = sx(planet.x); const py = sy(planet.y);
    const pr = Math.max(8, planet.r * 0.17);
    const g = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.4, 1, px, py, pr);
    g.addColorStop(0, planet.discovered ? planet.palette[0] : '#5a6d8a');
    g.addColorStop(1, planet.discovered ? planet.palette[2] : '#232f45');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    if (planet.ring && planet.discovered) {
      ctx.strokeStyle = `${planet.accent}99`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.8, pr * 0.55, -0.32, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (planet.wonderCharted) {
      ctx.strokeStyle = '#e3c2ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, pr + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = planet.discovered ? '#ffffff' : 'rgba(180,205,235,0.55)';
    ctx.fillText(planet.discovered ? planet.name : '?', px, py - pr - 12);
  }
  for (const station of state.galaxy.stations) {
    ctx.fillStyle = '#9fdcff';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚓', sx(station.x), sy(station.y));
    ctx.font = '600 12.5px system-ui, sans-serif';
    ctx.fillText(station.name, sx(station.x), sy(station.y) - 16);
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⌂', sx(state.galaxy.home.x), sy(state.galaxy.home.y));
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('Home', sx(state.galaxy.home.x), sy(state.galaxy.home.y) - 16);
  // Ship marker.
  ctx.save();
  ctx.translate(sx(state.ship.x), sy(state.ship.y));
  ctx.rotate(state.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(12, 0); ctx.lineTo(-8, -7); ctx.lineTo(-8, 7); ctx.closePath();
  ctx.fill();
  ctx.restore();
  labelPill(ctx, sx(state.ship.x), sy(state.ship.y) + 26, 'VELA', '#ffffff', 13);
  ctx.textAlign = 'left';
  labelPill(ctx, x + w / 2, y - 2, 'STAR CHART — ◎ wonder charted · dashed = sailed routes · C to close', '#9fdcff', 15);
}
