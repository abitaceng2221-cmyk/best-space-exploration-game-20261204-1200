// Vela Drift — Chart of the Hollow Stars.
// A survey voyage: scan named worlds, chart their wonders, land the rover
// for samples, trade minerals for fuel at stations, and bring the chart
// home before the tanks, the air or the hull give out.

import { WORLD, generateGalaxy, nearestPlanet, nearestStation } from './galaxy.js';
import { makeShip, makeRover, updateShipFlight, updateRoverDrive, updateParticles, collideWithAsteroids } from './ship.js';
import {
  SCIENCE_TARGET, WONDER_TARGET, logDiscovery, discoverPlanet, chartWonder,
  chooseUpgrade, collectSurfaceSite, collectSample,
} from './discoveries.js';
import { makeInput, drainPresses, drainClicks } from './input.js';
import {
  makeAudio, ensureAudio, playScan, playDiscovery, playSample, playThud,
  playDock, playAlarm, playWin,
} from './audio.js';
import { drawSpaceScene, drawStarChart } from './render-space.js';
import { drawSurfaceScene } from './render-surface.js';
import {
  VIEW, drawTopBar, drawResourcePanel, drawDiscoveryLog, drawBottomBar,
  drawMinimap, drawUpgradeChoice, drawHelpOverlay, drawEndOverlay, drawPaused,
} from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261204;
const shot = params.get('shot');

const input = makeInput(canvas);
const audio = makeAudio();
let state = newVoyage(seed);
if (shot) stageShot(state, shot);

function newVoyage(voyageSeed) {
  const galaxy = generateGalaxy(voyageSeed);
  const fresh = {
    seed: voyageSeed,
    galaxy,
    galaxyWidth: WORLD.width,
    galaxyHeight: WORLD.height,
    ship: makeShip(galaxy.home.x + 150, galaxy.home.y - 60),
    rover: makeRover(1000, 900),
    lander: { x: 1000, y: 900 },
    camera: { x: 0, y: 0 },
    mode: 'space', // space | surface | won | over
    surfacePlanet: null,
    surface: null,
    resources: { fuel: 100, oxygen: 100, hull: 100, minerals: 18, science: 0 },
    caps: { fuel: 100, oxygen: 100, hull: 100 },
    scanRange: 780,
    wonders: 0,
    samples: 0,
    log: [],
    particles: [],
    pulses: [],
    course: null,
    elapsed: 0,
    sol: 1,
    prompt: '',
    paused: false,
    showHelp: false,
    showTitle: !shot,
    showChart: false,
    pendingUpgrade: false,
    upgradesTaken: 0,
    upgradesOwned: [],
    endReason: '',
    lastDiscoveryAt: -99,
    alarmAt: 0,
    hitCooldown: 0,
  };
  fresh.ship.angle = -0.35;
  logDiscovery(fresh, 'Departed Home Beacon. The Hollow Stars are uncharted.', 'info');
  logDiscovery(fresh, 'Scan (Space) reveals worlds; click one to lay a course.', 'info');
  return fresh;
}

function restartVoyage() {
  state = newVoyage(seed);
  state.showTitle = false;
  if (shot) stageShot(state, shot);
}

function fireScan() {
  if (state.mode !== 'space') return;
  state.pulses.push({ x: state.ship.x, y: state.ship.y, radius: 24 });
  playScan(audio);
  let foundAny = false;
  for (const planet of state.galaxy.planets) {
    const dist = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
    if (dist <= state.scanRange + planet.r) {
      planet.scanned = true;
      if (discoverPlanet(state, planet, true)) foundAny = true;
    }
  }
  for (const station of state.galaxy.stations) {
    const dist = Math.hypot(station.x - state.ship.x, station.y - state.ship.y);
    if (dist <= state.scanRange && !station.discovered) {
      station.discovered = true;
      logDiscovery(state, `Station in range: ${station.name} (F to dock)`, 'info');
      foundAny = true;
    }
  }
  if (foundAny) playDiscovery(audio);
}

function setCourse(worldX, worldY) {
  let target = { x: worldX, y: worldY, name: 'waypoint' };
  for (const planet of state.galaxy.planets) {
    if (Math.hypot(planet.x - worldX, planet.y - worldY) < planet.r + 70) {
      target = { x: planet.x, y: planet.y, name: planet.name };
      break;
    }
  }
  for (const station of state.galaxy.stations) {
    if (Math.hypot(station.x - worldX, station.y - worldY) < 90) {
      target = { x: station.x, y: station.y, name: station.name };
    }
  }
  if (Math.hypot(state.galaxy.home.x - worldX, state.galaxy.home.y - worldY) < 110) {
    target = { x: state.galaxy.home.x, y: state.galaxy.home.y, name: 'Home Beacon' };
  }
  state.course = target;
  logDiscovery(state, `Course laid for ${target.name}.`, 'info');
}

function landOn(planet) {
  state.mode = 'surface';
  state.surfacePlanet = planet;
  state.surface = planet.surface;
  state.lander = { x: 1000, y: 900 };
  state.rover = makeRover(1085, 955);
  state.rover.angle = -0.5;
  planet.landed = true;
  if (!planet.discovered) discoverPlanet(state, planet, false);
  if (planet.wonder && !planet.wonderCharted) chartWonder(state, planet);
  logDiscovery(state, `Touched down on ${planet.name}. Oxygen is precious down here.`, 'planet');
  playDock(audio);
}

function liftOff() {
  const planet = state.surfacePlanet;
  state.mode = 'space';
  state.ship.x = planet.x + planet.r + 150;
  state.ship.y = planet.y - 40;
  state.ship.vx = 60;
  state.ship.vy = -30;
  state.surfacePlanet = null;
  state.surface = null;
  logDiscovery(state, `Lifted off ${planet.name}, samples stowed.`, 'info');
  playDock(audio);
}

function dockAt(station) {
  const res = state.resources;
  const fuelNeed = state.caps.fuel - res.fuel;
  const hullNeed = state.caps.hull - res.hull;
  const oxyNeed = state.caps.oxygen - res.oxygen;
  const cost = Math.ceil((fuelNeed + hullNeed + oxyNeed) / 14);
  if (cost <= 0) {
    state.prompt = `${station.name}: tanks full, hull sound. Safe sailing.`;
    return;
  }
  if (res.minerals < cost) {
    state.prompt = `${station.name}: full service costs ${cost} minerals — you carry ${Math.floor(res.minerals)}.`;
    playAlarm(audio);
    return;
  }
  res.minerals -= cost;
  res.fuel = state.caps.fuel;
  res.hull = state.caps.hull;
  res.oxygen = state.caps.oxygen;
  logDiscovery(state, `Docked at ${station.name}: refuelled, repaired, aired (−${cost} minerals)`, 'info');
  playDock(audio);
}

function endVoyage(won, reason) {
  state.mode = won ? 'won' : 'over';
  state.endReason = reason;
  state.pendingUpgrade = false;
  logDiscovery(state, reason, won ? 'wonder' : 'warn');
  if (won) playWin(audio); else playThud(audio);
}

function checkVoyageEnd() {
  const res = state.resources;
  if (res.hull <= 0) {
    endVoyage(false, 'The hull gave way among the rocks. The chart ends mid-sentence.');
    return;
  }
  if (res.oxygen <= 0) {
    endVoyage(false, state.mode === 'surface'
      ? 'The rover air ran out far from the lander. The surface keeps its samples.'
      : 'The cabin air ran out. The Vela drifts on, quiet and uncharted.');
    return;
  }
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  const nearStation = nearestStation(state.galaxy, state.ship.x, state.ship.y).distance < 190;
  if (state.mode === 'space' && res.fuel <= 0 && speed < 26 && !nearStation) {
    endVoyage(false, 'Tanks dry and drift spent: stranded between named stars.');
    return;
  }
  const homeDist = Math.hypot(state.galaxy.home.x - state.ship.x, state.galaxy.home.y - state.ship.y);
  if (
    state.mode === 'space' && homeDist < 130 &&
    state.wonders >= WONDER_TARGET && res.science >= SCIENCE_TARGET
  ) {
    endVoyage(true, 'You brought the chart home: five wonders named, the Hollow Stars no longer hollow.');
  }
}

function handlePresses(presses) {
  for (const press of presses) {
    if (press === 'any') {
      ensureAudio(audio);
      if (state.showTitle) state.showTitle = false;
      continue;
    }
    if (press === 'restart') { restartVoyage(); continue; }
    if (press === 'mute') { audio.muted = !audio.muted; continue; }
    if (press === 'help') { state.showHelp = !state.showHelp; state.showTitle = false; continue; }
    if (press === 'pause') { state.paused = !state.paused; continue; }
    if (state.paused || state.mode === 'won' || state.mode === 'over') continue;
    if (press === 'upgrade1' || press === 'upgrade2' || press === 'upgrade3') {
      const chosen = chooseUpgrade(state, Number(press.slice(-1)) - 1);
      if (chosen) playDiscovery(audio);
      continue;
    }
    if (state.pendingUpgrade) continue;
    if (press === 'chart') state.showChart = !state.showChart;
    if (press === 'scan' && !state.showChart) fireScan();
    if (press === 'interact') {
      if (state.mode === 'surface') {
        const dist = Math.hypot(state.rover.x - state.lander.x, state.rover.y - state.lander.y);
        if (dist < 150) liftOff();
        else state.prompt = 'Return to the lander to lift off.';
      } else if (state.mode === 'space') {
        const { planet, distance } = nearestPlanet(state.galaxy, state.ship.x, state.ship.y);
        if (planet && distance < 190) landOn(planet);
        else state.prompt = 'No planet close enough to land — fly nearer, then press E.';
      }
    }
    if (press === 'dock' && state.mode === 'space') {
      const { station, distance } = nearestStation(state.galaxy, state.ship.x, state.ship.y);
      if (station && distance < 210) dockAt(station);
      else state.prompt = 'No station in docking range.';
    }
  }
}

function handleClicks(clicks) {
  for (const click of clicks) {
    ensureAudio(audio);
    state.showTitle = false;
    if (state.paused || state.pendingUpgrade || state.mode !== 'space') continue;
    const worldX = click.x + state.camera.x;
    const worldY = click.y + state.camera.y;
    setCourse(worldX, worldY);
    fireScan();
  }
}

function updateSpace(dt) {
  const speed = updateShipFlight(state, input, dt);
  for (const rock of state.galaxy.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.spin += dt * 0.05;
    if (rock.x < 80 || rock.x > WORLD.width - 80) rock.vx *= -1;
    if (rock.y < 80 || rock.y > WORLD.height - 80) rock.vy *= -1;
  }
  state.hitCooldown = Math.max(0, state.hitCooldown - dt);
  collideWithAsteroids(state, (impact) => {
    if (state.hitCooldown > 0) return;
    state.hitCooldown = 0.7;
    const damage = Math.min(16, 4 + impact / 22);
    state.resources.hull = Math.max(0, state.resources.hull - damage);
    logDiscovery(state, `Asteroid strike! Hull −${Math.round(damage)}. Brake earlier next time.`, 'warn');
    playThud(audio);
  });
  // Cabin oxygen sips slowly in space; surfaces are the real drain.
  state.resources.oxygen = Math.max(0, state.resources.oxygen - dt * 0.14);
  if (state.course && Math.hypot(state.course.x - state.ship.x, state.course.y - state.ship.y) < 90) {
    logDiscovery(state, `Arrived: ${state.course.name}.`, 'info');
    state.course = null;
  }
  const { planet, distance } = nearestPlanet(state.galaxy, state.ship.x, state.ship.y);
  const { station, distance: stationDist } = nearestStation(state.galaxy, state.ship.x, state.ship.y);
  if (planet && distance < 190) {
    state.prompt = `E — land on ${planet.name} (${planet.kind})`;
    if (!planet.discovered) discoverPlanet(state, planet, false);
  } else if (station && stationDist < 210) {
    state.prompt = `F — dock at ${station.name} (fuel · oxygen · repairs for minerals)`;
  } else if (state.resources.fuel < 18) {
    state.prompt = 'Fuel low — a station or an ice spring would help.';
  } else if (speed > 330) {
    state.prompt = 'Drift is fast — S brakes before the rocks do.';
  } else {
    state.prompt = '';
  }
}

function updateSurface(dt) {
  updateRoverDrive(state, input, dt);
  state.resources.oxygen = Math.max(0, state.resources.oxygen - dt * 1.15);
  const planet = state.surfacePlanet;
  for (const sample of state.surface.samples) {
    if (!sample.taken && Math.hypot(sample.x - state.rover.x, sample.y - state.rover.y) < 46) {
      sample.taken = true;
      collectSample(state, planet);
      playSample(audio);
    }
  }
  for (const site of state.surface.sites) {
    if (!site.found && Math.hypot(site.x - state.rover.x, site.y - state.rover.y) < site.r + 42) {
      collectSurfaceSite(state, planet, site);
      playDiscovery(audio);
    }
  }
  const landerDist = Math.hypot(state.rover.x - state.lander.x, state.rover.y - state.lander.y);
  if (state.resources.oxygen < 26) {
    state.prompt = 'Oxygen low — get back to the lander, or find a geyser field.';
    if (state.elapsed - state.alarmAt > 2.4) { state.alarmAt = state.elapsed; playAlarm(audio); }
  } else if (landerDist < 150) {
    state.prompt = 'E — lift off and return to orbit';
  } else {
    state.prompt = 'Drive over crystals and sites; oxygen drains while you roam.';
  }
}

function update(dt) {
  handlePresses(drainPresses(input));
  handleClicks(drainClicks(input));
  if (state.paused || state.mode === 'won' || state.mode === 'over') return;
  if (state.showTitle || state.showHelp) return;
  state.elapsed += dt;
  state.sol = 1 + Math.floor(state.elapsed / 150);
  for (const pulse of state.pulses) pulse.radius += dt * 620;
  state.pulses = state.pulses.filter((p) => p.radius <= state.scanRange);
  updateParticles(state, dt);
  if (!state.pendingUpgrade && !state.showChart) {
    if (state.mode === 'space') updateSpace(dt);
    else if (state.mode === 'surface') updateSurface(dt);
  }
  checkVoyageEnd();
  updateCamera();
}

function updateCamera() {
  if (state.mode === 'surface') {
    state.camera.x = clamp(state.rover.x - VIEW.width / 2, 0, state.surface.width - VIEW.width + 360);
    state.camera.y = clamp(state.rover.y - VIEW.height / 2, -60, state.surface.height - VIEW.height + 120);
  } else {
    state.camera.x = clamp(state.ship.x - VIEW.width / 2, -120, WORLD.width - VIEW.width + 120);
    state.camera.y = clamp(state.ship.y - VIEW.height / 2, -120, WORLD.height - VIEW.height + 120);
  }
  input.mouseWorldX = input.mouseX + state.camera.x;
  input.mouseWorldY = input.mouseY + state.camera.y;
}

function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

function render() {
  if (state.mode === 'surface') drawSurfaceScene(ctx, state);
  else drawSpaceScene(ctx, state);
  if (state.showChart) drawStarChart(ctx, state);
  drawTopBar(ctx, state);
  drawResourcePanel(ctx, state);
  drawDiscoveryLog(ctx, state);
  drawMinimap(ctx, state);
  drawBottomBar(ctx, state);
  drawPaused(ctx, state);
  drawUpgradeChoice(ctx, state);
  drawHelpOverlay(ctx, state);
  drawEndOverlay(ctx, state);
}

// --- Staged screenshot scenes: posed states of the real game ---------------
function stageShot(st, name) {
  st.showTitle = false;
  // Posed scenes set their own numbers, so milestone offers stay quiet
  // except in the discovery scene, which raises one by hand.
  st.upgradesTaken = 99;
  const ringed = st.galaxy.planets.find((p) => p.name === 'Mirelle')
    || st.galaxy.planets.find((p) => p.ring) || st.galaxy.planets[0];
  const others = st.galaxy.planets.filter((p) => p !== ringed);
  if (name === 'cover') {
    st.elapsed = 212; st.sol = 2;
    discoverPlanet(st, others[0], true);
    discoverPlanet(st, ringed, true);
    st.ship.x = ringed.x - 415;
    st.ship.y = ringed.y + 235;
    st.ship.vx = 215; st.ship.vy = -72;
    st.ship.angle = Math.atan2(ringed.y - 30 - st.ship.y, ringed.x - st.ship.x);
    st.ship.thrusting = true;
    st.resources = { fuel: 68, oxygen: 84, hull: 92, minerals: 37, science: 54 };
    st.wonders = 1;
    st.course = { x: ringed.x, y: ringed.y, name: ringed.name };
    st.pulses.push({ x: st.ship.x, y: st.ship.y, radius: 430 });
    // Keep the posed frame readable: no rock parked on the ship's tail.
    for (const rock of st.galaxy.asteroids) {
      if (Math.hypot(rock.x - st.ship.x, rock.y - st.ship.y) < 175) {
        rock.x -= 210; rock.y -= 130;
      }
    }
    seedEngineTrail(st);
    logDiscovery(st, `Course laid for ${ringed.name} — ringed ember desert.`, 'info');
    st.prompt = `E — land on ${ringed.name} when close`;
    st.camera.x = st.ship.x - 385;
    st.camera.y = st.ship.y - 500;
    return;
  } else if (name === 'surface') {
    st.elapsed = 486; st.sol = 4;
    const planet = ringed;
    discoverPlanet(st, planet, true);
    landOn(planet);
    st.rover.x = 1240; st.rover.y = 760; st.rover.angle = -0.45;
    st.rover.vx = 90; st.rover.vy = -40;
    // Pose sites/samples around the rover so the frame tells the story.
    const kinds = ['crystal spire', 'ancient ruin', 'geyser field'];
    planet.surface.sites.slice(0, 3).forEach((site, i) => {
      site.kind = kinds[i];
      site.x = [1420, 980, 1450][i];
      site.y = [620, 560, 960][i];
    });
    planet.surface.sites.slice(3).forEach((site, i) => {
      site.x = 260 + i * 1500;
      site.y = 240 + i * 1000;
    });
    planet.surface.samples.slice(0, 4).forEach((sample, i) => {
      sample.x = [1130, 1360, 1180, 1460][i];
      sample.y = [880, 830, 640, 700][i];
    });
    planet.surface.samples.slice(5).forEach((sample, i) => {
      sample.x = 300 + i * 420;
      sample.y = 1250;
    });
    planet.surface.samples[4].taken = true;
    collectSample(st, planet);
    for (let i = 0; i < 16; i++) {
      st.rover.tracks.push({
        x: st.rover.x - 24 - i * 17, y: st.rover.y + 14 + i * 8,
        angle: st.rover.angle, life: 12,
      });
    }
    st.resources = { fuel: 57, oxygen: 63, hull: 88, minerals: 44, science: 81 };
    st.wonders = 2;
    st.prompt = 'Drive over crystals and sites; oxygen drains while you roam.';
  } else if (name === 'chart') {
    st.elapsed = 640; st.sol = 5;
    st.galaxy.planets.slice(0, 9).forEach((planet) => discoverPlanet(st, planet, true));
    st.resources = { fuel: 49, oxygen: 77, hull: 81, minerals: 52, science: 96 };
    st.wonders = 4;
    st.galaxy.stations.forEach((station) => { station.discovered = true; });
    const target = st.galaxy.planets.find((p) => !p.discovered) || ringed;
    st.ship.x = 2500; st.ship.y = 1750; st.ship.angle = -0.5;
    st.ship.vx = 150; st.ship.vy = -60;
    st.course = { x: target.x, y: target.y, name: target.name };
    st.showChart = true;
    logDiscovery(st, `Course laid for ${target.name}.`, 'info');
  } else if (name === 'discovery') {
    st.elapsed = 398; st.sol = 3;
    const wonderWorld = st.galaxy.planets.find((p) => p.name === 'Thalune') || ringed;
    discoverPlanet(st, others[0], true);
    discoverPlanet(st, ringed, true);
    discoverPlanet(st, wonderWorld, true);
    st.ship.x = wonderWorld.x - 360;
    st.ship.y = wonderWorld.y + 460;
    st.ship.vx = 120; st.ship.vy = -40;
    st.ship.angle = Math.atan2(wonderWorld.y - st.ship.y, wonderWorld.x - st.ship.x);
    st.ship.thrusting = true;
    st.resources = { fuel: 61, oxygen: 79, hull: 74, minerals: 41, science: 90 };
    st.wonders = 3;
    st.pulses.push({ x: st.ship.x, y: st.ship.y, radius: 520 });
    seedEngineTrail(st);
    st.pendingUpgrade = true;
    logDiscovery(st, 'Discovery milestone — choose an upgrade (1 / 2 / 3)', 'upgrade');
    st.camera.x = st.ship.x - 400;
    st.camera.y = st.ship.y - 610;
    return;
  }
  updateCamera();
}

function seedEngineTrail(st) {
  for (let i = 0; i < 46; i++) {
    const back = st.ship.angle + Math.PI;
    const dist = 26 + i * 7;
    st.particles.push({
      x: st.ship.x + Math.cos(back) * dist + (Math.sin(i * 12.9898) * 9),
      y: st.ship.y + Math.sin(back) * dist + (Math.cos(i * 7.233) * 9),
      vx: 0, vy: 0,
      life: 1 - i / 60, maxLife: 1,
      size: 2.5 + (i % 4),
      color: i % 3 ? '#7fd4ff' : '#ffe9a8',
    });
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (shot) {
    // Screenshot scenes hold their posed camera and state; only render is live.
  } else {
    update(dt);
  }
  render();
  requestAnimationFrame(frame);
}
if (!shot) updateCamera();
render();
requestAnimationFrame(frame);
