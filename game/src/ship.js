// Flight model for the survey ship Vela and the surface rover: thrust,
// drift, braking, strafe and gentle collision response. Pure state math —
// rendering lives in render-space.js / render-surface.js.

export function makeShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -0.4, thrusting: false, braking: false,
    radius: 20, trail: [],
  };
}

export function makeRover(x, y) {
  return { x, y, vx: 0, vy: 0, angle: 0.6, radius: 18, tracks: [] };
}

export function angleLerp(a, b, t) {
  let diff = (b - a) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, t);
}

export function updateShipFlight(state, input, dt) {
  const ship = state.ship;
  const res = state.resources;
  ship.thrusting = false;
  ship.braking = false;
  if (input.mouseSeen) {
    const aim = Math.atan2(input.mouseWorldY - ship.y, input.mouseWorldX - ship.x);
    ship.angle = angleLerp(ship.angle, aim, dt * 7);
  }
  if (input.left) ship.angle -= dt * 2.4;
  if (input.right) ship.angle += dt * 2.4;

  const thrustPower = 265;
  if (input.up && res.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * thrustPower * dt;
    ship.vy += Math.sin(ship.angle) * thrustPower * dt;
    res.fuel = Math.max(0, res.fuel - dt * 2.1);
    ship.thrusting = true;
    spawnEngineParticles(state, dt);
  }
  if (input.down && res.fuel > 0) {
    // Braking burns a little fuel and kills drift fast — the core route
    // decision: arrive hot and cheap, or slow and safe.
    const brake = Math.exp(-dt * 1.9);
    ship.vx *= brake; ship.vy *= brake;
    res.fuel = Math.max(0, res.fuel - dt * 0.9);
    ship.braking = true;
  }
  const strafe = 150;
  if (input.strafeLeft && res.fuel > 0) {
    ship.vx += Math.cos(ship.angle - Math.PI / 2) * strafe * dt;
    ship.vy += Math.sin(ship.angle - Math.PI / 2) * strafe * dt;
    res.fuel = Math.max(0, res.fuel - dt * 0.7);
  }
  if (input.strafeRight && res.fuel > 0) {
    ship.vx += Math.cos(ship.angle + Math.PI / 2) * strafe * dt;
    ship.vy += Math.sin(ship.angle + Math.PI / 2) * strafe * dt;
    res.fuel = Math.max(0, res.fuel - dt * 0.7);
  }
  // Space is nearly frictionless: a whisper of drag keeps drift readable.
  const drag = Math.exp(-dt * 0.055);
  ship.vx *= drag; ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = 430;
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(60, Math.min(state.galaxyWidth - 60, ship.x));
  ship.y = Math.max(60, Math.min(state.galaxyHeight - 60, ship.y));
  return speed;
}

export function spawnEngineParticles(state, dt) {
  const ship = state.ship;
  const count = Math.max(1, Math.round(dt * 90));
  for (let i = 0; i < count; i++) {
    const back = ship.angle + Math.PI + (Math.random() - 0.5) * 0.55;
    const speed = 130 + Math.random() * 150;
    state.particles.push({
      x: ship.x + Math.cos(ship.angle + Math.PI) * 22,
      y: ship.y + Math.sin(ship.angle + Math.PI) * 22,
      vx: ship.vx * 0.35 + Math.cos(back) * speed,
      vy: ship.vy * 0.35 + Math.sin(back) * speed,
      life: 0.55 + Math.random() * 0.5,
      maxLife: 1,
      size: 2 + Math.random() * 4,
      color: Math.random() < 0.4 ? '#ffe9a8' : '#7fd4ff',
    });
  }
}

export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.exp(-dt * 1.4); p.vy *= Math.exp(-dt * 1.4);
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0).slice(-420);
}

export function collideWithAsteroids(state, onHit) {
  const ship = state.ship;
  for (const rock of state.galaxy.asteroids) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    const minDist = rock.r + ship.radius;
    if (dist > 0 && dist < minDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      ship.x = rock.x + nx * minDist;
      ship.y = rock.y + ny * minDist;
      const impact = Math.abs(ship.vx * nx + ship.vy * ny);
      ship.vx = ship.vx - 1.6 * (ship.vx * nx + ship.vy * ny) * nx;
      ship.vy = ship.vy - 1.6 * (ship.vx * nx + ship.vy * ny) * ny;
      ship.vx *= 0.72; ship.vy *= 0.72;
      if (impact > 55) onHit(impact);
    }
  }
}

export function updateRoverDrive(state, input, dt) {
  const rover = state.rover;
  const accel = 340;
  let ax = 0;
  let ay = 0;
  if (input.up) ay -= accel;
  if (input.down) ay += accel;
  if (input.left || input.strafeLeft) ax -= accel;
  if (input.right || input.strafeRight) ax += accel;
  rover.vx += ax * dt;
  rover.vy += ay * dt;
  const grip = Math.exp(-dt * 2.6);
  rover.vx *= grip; rover.vy *= grip;
  rover.x += rover.vx * dt;
  rover.y += rover.vy * dt;
  const speed = Math.hypot(rover.vx, rover.vy);
  if (speed > 24) rover.angle = angleLerp(rover.angle, Math.atan2(rover.vy, rover.vx), dt * 8);
  rover.x = Math.max(50, Math.min(state.surface.width - 50, rover.x));
  rover.y = Math.max(50, Math.min(state.surface.height - 50, rover.y));
  if (speed > 40 && Math.random() < dt * 22) {
    rover.tracks.push({ x: rover.x, y: rover.y, angle: rover.angle, life: 14 });
    if (rover.tracks.length > 260) rover.tracks.shift();
  }
  for (const track of rover.tracks) track.life -= dt;
  rover.tracks = rover.tracks.filter((t) => t.life > 0);
  return speed;
}
