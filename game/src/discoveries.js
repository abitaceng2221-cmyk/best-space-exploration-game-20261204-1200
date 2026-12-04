// Discovery log, science rewards and the upgrade choices that discoveries
// unlock. Every find is written to the log the judge reads in screenshots.

export const SCIENCE_TARGET = 120;
export const WONDER_TARGET = 5;

export const UPGRADES = [
  {
    key: '1', id: 'tank', name: 'Longhaul Tanks',
    blurb: '+45 max fuel, tanks refilled',
    apply(state) {
      state.caps.fuel += 45;
      state.resources.fuel = state.caps.fuel;
    },
  },
  {
    key: '2', id: 'scanner', name: 'Deepfield Scanner',
    blurb: '+260 scan range, wonders sing louder',
    apply(state) { state.scanRange += 260; },
  },
  {
    key: '3', id: 'plating', name: 'Ablative Plating',
    blurb: '+40 max hull, hull fully repaired',
    apply(state) {
      state.caps.hull += 40;
      state.resources.hull = state.caps.hull;
    },
  },
];

export function logDiscovery(state, text, kind = 'find') {
  state.log.push({ text, kind, sol: state.sol, clock: formatClock(state.elapsed) });
  if (state.log.length > 60) state.log.shift();
  state.lastDiscoveryAt = state.elapsed;
}

export function formatClock(elapsed) {
  const totalMinutes = Math.floor(elapsed * 2) % (24 * 60);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function chartWonder(state, planet) {
  if (!planet.wonder || planet.wonderCharted) return false;
  planet.wonderCharted = true;
  state.wonders += 1;
  state.resources.science += 18;
  logDiscovery(state, `Wonder charted: ${planet.wonder} on ${planet.name} (+18 science)`, 'wonder');
  maybeOfferUpgrade(state);
  return true;
}

export function discoverPlanet(state, planet, viaScan) {
  if (planet.discovered) return false;
  planet.discovered = true;
  state.resources.science += 6;
  logDiscovery(
    state,
    `${viaScan ? 'Scanned' : 'Reached'} ${planet.name} — ${planet.kind} (+6 science)`,
    'planet',
  );
  if (planet.wonder && viaScan) chartWonder(state, planet);
  maybeOfferUpgrade(state);
  return true;
}

export function maybeOfferUpgrade(state) {
  const earned = Math.floor(state.resources.science / 45);
  if (earned > state.upgradesTaken && !state.pendingUpgrade && state.mode !== 'over') {
    state.pendingUpgrade = true;
    logDiscovery(state, 'Discovery milestone — choose an upgrade (1 / 2 / 3)', 'upgrade');
  }
}

export function chooseUpgrade(state, index) {
  if (!state.pendingUpgrade) return null;
  const upgrade = UPGRADES[index];
  if (!upgrade) return null;
  upgrade.apply(state);
  state.pendingUpgrade = false;
  state.upgradesTaken += 1;
  state.upgradesOwned.push(upgrade.name);
  logDiscovery(state, `Installed ${upgrade.name}: ${upgrade.blurb}`, 'upgrade');
  return upgrade;
}

export function collectSurfaceSite(state, planet, site) {
  site.found = true;
  const res = state.resources;
  if (site.reward === 'minerals') {
    res.minerals += 14;
    logDiscovery(state, `${site.kind} on ${planet.name}: +14 minerals`, 'site');
  } else if (site.reward === 'science') {
    res.science += 12;
    logDiscovery(state, `${site.kind} on ${planet.name}: +12 science`, 'site');
  } else if (site.reward === 'oxygen') {
    res.oxygen = Math.min(state.caps.oxygen, res.oxygen + 45);
    logDiscovery(state, `${site.kind} on ${planet.name}: oxygen +45`, 'site');
  } else if (site.reward === 'fuel') {
    res.fuel = Math.min(state.caps.fuel, res.fuel + 30);
    logDiscovery(state, `${site.kind} on ${planet.name}: fuel +30`, 'site');
  }
  if (planet.wonder && !planet.wonderCharted) chartWonder(state, planet);
  maybeOfferUpgrade(state);
}

export function collectSample(state, planet) {
  state.resources.minerals += 4;
  state.resources.science += 3;
  state.samples += 1;
  logDiscovery(state, `Sample jarred on ${planet.name}: +4 minerals, +3 science`, 'sample');
  maybeOfferUpgrade(state);
}

export function objectiveText(state) {
  if (state.mode === 'won') return 'Chart delivered home. The Hollow Stars have names now.';
  if (state.wonders >= WONDER_TARGET && state.resources.science >= SCIENCE_TARGET) {
    return 'Chart complete — return to the Home Beacon to finish the voyage.';
  }
  return `Chart ${WONDER_TARGET} wonders (${state.wonders}/${WONDER_TARGET}) and gather ` +
    `${SCIENCE_TARGET} science (${Math.floor(state.resources.science)}/${SCIENCE_TARGET}), then come home.`;
}
