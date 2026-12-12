import * as THREE from 'three';
import { pushCircle, overFootprint } from './collide.js';

// Player controller: turns stick input into 林慢慢 walking, trotting, jumping and climbing onto
// furniture, and drives the rig + moods. Physics is a simple circle-vs-box world: boxes whose top
// is within a small step are walkable ground, taller ones push the cat out sideways.

const WALK_SPEED = 7.2;     // full stick while walking (a brisk trot at the top); doubled (James 2026-12-04)
const RUN_SPEED = 18.4;     // full stick while running (a real gallop); doubled (James 2026-12-04)
// stamina, in seconds of running (James 2026-12-03): 20 s full; refills whenever not running
// (walking, sitting, anything); empty -> full takes 10 s. Once empty, no running until full.
const STAMINA_MAX = 20;
const STAMINA_REFILL = STAMINA_MAX / 10;
const RUNNING = 9;
const ACCEL = 12;
const DECEL = 16;
const TURN = 10;            // rad/s
const GRAVITY = 32;
const FALL_GRAVITY = 40;
const JUMP_V = 15.5;        // ~3.4 units high: bed, cabinet, scooter seat; hammock from the cabinet
const STEP = 0.45;
const RADIUS = 0.6;
const HEIGHT = 1.6;
const COYOTE = 0.12;
const BUFFER = 0.15;

const IDLE_SIT = 1.4;
const IDLE_LOAF = 14;
const IDLE_SLEEP = 30;

export function createPlayer(cat, world, hooks) {
  const pos = world.spawn.clone();
  const vel = new THREE.Vector3();
  let vy = 0;
  let heading = Math.PI; // facing north (into the room, toward the door)
  let grounded = true;
  let airT = 0;
  let jumpBuf = 0;
  let idleT = 0;
  let busy = null; // resting / scripted state
  let moodTimer = 0;
  let moodSource = null;
  let stamina = STAMINA_MAX;
  let exhausted = false;
  let drive = null; // { seat(out), heading() } while sitting in the car
  const limits = { speed: 1, noRun: false }; // set by the needs (hunger, tiredness)

  cat.object.position.copy(pos);
  cat.object.rotation.y = heading;
  cat.setAction('move');

  function setMood(name, seconds = 0, source = 'temp') {
    cat.setMood(name);
    moodTimer = seconds;
    moodSource = source;
  }

  function clearMood() {
    if (moodSource) cat.setMood('neutral');
    moodSource = null;
    moodTimer = 0;
  }

  // snap into a resting spot (bed, hammock, bag ...) with an optional little hop
  function rest({ x, y, z, action, mood, line, hop = false, face, kind }) {
    busy = {
      from: pos.clone(), to: new THREE.Vector3(x, y, z), t: 0, dur: hop ? 0.45 : 0.3, hop,
      action, mood, face: face ?? heading, kind,
    };
    vel.set(0, 0, 0);
    vy = 0;
    cat.setAction(hop ? 'air' : 'move');
    if (line) hooks.say(line);
  }

  // nearby solids come from the world's spatial grid (plus traffic), refreshed once per step
  let cands = [];
  let onDeck = false; // (standing on a road viaduct, see groundHeight)
  function groundHeight(x, y, z) {
    let gy = 0;
    const r = RADIUS * 0.6;
    for (const c of cands) {
      if (!c.enabled) continue;
      if (c.max.y > y + STEP) continue;
      if (!overFootprint(x, z, r, c)) continue;
      if (c.max.y > gy) gy = c.max.y;
    }
    // a road viaduct's top (James 2026-12-06 上快速道路): the cat walks on it like on the ground
    const d = (world.footDeckAt || world.deckAt)?.call(world, x, z, y - 1.5, 4, 0);
    if (d && d.h <= y + STEP && d.h > gy) gy = d.h;
    return gy;
  }
  // up on a viaduct the parapets keep her in: a step that leaves the deck is undone
  const offDeck = (x, z) => !(world.footDeckAt || world.deckAt).call(world, x, z, pos.y - 1.5, 4, 0);

  // Things that stand still (walls, furniture, buildings) always push the cat out. People on
  // their feet only nudge it aside where there is room: someone walking into the cat used to
  // shove it along and straight through a wall or a cupboard (James 2026-12-04: sliding and
  // going through walls indoors). With no room to step aside the cat stays put and they brush past.
  const probe = { x: 0, z: 0 };
  const inReach = (c) => c.enabled && !c.platform && c.max.y > pos.y + STEP && c.min.y < pos.y + HEIGHT;
  const mover = (c) => c.person || c.ped;
  function pushOut() {
    for (let pass = 0; pass < 2; pass++) for (const c of cands) if (inReach(c) && !mover(c)) pushCircle(pos, RADIUS, c);
    for (const c of cands) {
      if (!inReach(c) || !mover(c)) continue;
      const bx = pos.x;
      const bz = pos.z;
      if (!pushCircle(pos, RADIUS, c)) continue;
      probe.x = pos.x;
      probe.z = pos.z;
      let jammed = false;
      for (const w of cands) if (inReach(w) && !mover(w) && pushCircle(probe, RADIUS - 0.03, w)) { jammed = true; break; }
      if (jammed) { pos.x = bx; pos.z = bz; }
    }
  }

  function step(dt, input) {
    const mag = Math.min(1, Math.hypot(input.x, input.y));

    // ---- resting / scripted ----
    if (busy) {
      stamina = Math.min(STAMINA_MAX, stamina + STAMINA_REFILL * dt);
      if (exhausted && stamina >= STAMINA_MAX) exhausted = false;
      if (busy.t < 1) {
        busy.t = Math.min(1, busy.t + dt / busy.dur);
        const k = busy.t * busy.t * (3 - 2 * busy.t);
        pos.lerpVectors(busy.from, busy.to, k);
        if (busy.hop) pos.y += Math.sin(Math.PI * busy.t) * 1.2;
        heading = lerpAngle(heading, busy.face, k);
        if (busy.t >= 1) {
          cat.setAction(busy.action);
          setMood(busy.mood, 0, 'rest');
        }
      } else if (mag > 0.3 || input.jump) {
        // get up and carry on from wherever we were resting
        busy = null;
        clearMood();
        cat.setAction('move');
        idleT = 0;
        if (input.jump) jumpBuf = BUFFER;
      }
      if (busy) return;
    }

    // ---- horizontal movement ----
    // needs: too hungry to run, too tired to walk fast
    const canRun = input.run && !exhausted && stamina > 0 && !limits.noRun;
    const want = new THREE.Vector3(input.x, 0, -input.y);
    if (mag > 0) want.normalize().multiplyScalar((canRun ? RUN_SPEED : WALK_SPEED) * mag * limits.speed);
    const rate = mag > 0 ? ACCEL : DECEL;
    vel.x += (want.x - vel.x) * (1 - Math.exp(-dt * rate));
    vel.z += (want.z - vel.z) * (1 - Math.exp(-dt * rate));
    const speed = Math.hypot(vel.x, vel.z);
    // stamina drains only while actually running fast; it refills the rest of the time
    // (input.tireless: the lecture's 自動模式 runs her between students without wearing her out, James 2026-12-06)
    if (speed > RUNNING && canRun && !input.tireless) {
      stamina = Math.max(0, stamina - dt);
      if (stamina === 0) {
        exhausted = true;
        hooks.say('跑不動了……先用走的，喘口氣。');
        setMood('sleepy', 3);
        hooks.onExhausted?.();
      }
    } else {
      stamina = Math.min(STAMINA_MAX, stamina + STAMINA_REFILL * dt);
      if (exhausted && stamina >= STAMINA_MAX) exhausted = false;
    }
    if (speed > 0.15) heading = lerpAngle(heading, Math.atan2(vel.x, vel.z), 1 - Math.exp(-dt * TURN));

    // ---- jump & gravity ----
    if (input.jump) jumpBuf = BUFFER;
    jumpBuf = Math.max(0, jumpBuf - dt);
    airT = grounded ? 0 : airT + dt;
    if (jumpBuf > 0 && (grounded || airT < COYOTE)) {
      vy = JUMP_V;
      grounded = false;
      jumpBuf = 0;
      airT = COYOTE;
    }

    // sub-step so fast falls never tunnel through a thin platform
    const n = Math.ceil(dt / (1 / 120));
    const h = dt / n;
    const wasGrounded = grounded;
    cands = world.near(pos.x, pos.z, 4);
    for (let i = 0; i < n; i++) {
      const ox = pos.x;
      const oz = pos.z;
      pos.x += vel.x * h;
      pos.z += vel.z * h;
      pushOut();
      // the river: cats don't swim (bridges are fine; nor up on a viaduct over it)
      if (pos.y < 1 && world.blocked(pos.x, pos.z)) { pos.x = ox; pos.z = oz; }
      if (onDeck && offDeck(pos.x, pos.z)) { pos.x = ox; pos.z = oz; }
      vy -= (vy > 0 ? GRAVITY : FALL_GRAVITY) * h;
      pos.y += vy * h;
      const gy = groundHeight(pos.x, pos.y, pos.z);
      onDeck = pos.y > 0.6 && !!(world.footDeckAt || world.deckAt)?.call(world, pos.x, pos.z, gy, 0.05, 0.3);
      if (pos.y <= gy) {
        pos.y = gy;
        vy = 0;
        grounded = true;
      } else if (pos.y > gy + 0.02) {
        grounded = false;
      }
      // walking off a step: stick to the ground if it is just below
      if (wasGrounded && !grounded && vy <= 0 && pos.y - gy < STEP) {
        pos.y = gy;
        grounded = true;
      }
    }

    // ---- rig & idle behaviour ----
    const moving = mag > 0 || speed > 0.2;
    if (!grounded) {
      cat.setAction('air');
      cat.setAir(vy);
      idleT = 0;
    } else if (!wasGrounded) {
      cat.setAction('land');
    } else if (moving) {
      if (cat.getAction() !== 'land') cat.setAction('move');
      cat.setMove(speed);
      if (idleT > IDLE_SIT && moodSource === 'idle') clearMood();
      idleT = 0;
    } else {
      idleT += dt;
      cat.setMove(0);
      if (idleT > IDLE_SLEEP) {
        if (cat.getMood() !== 'asleep') setMood('asleep', 0, 'idle');
      } else if (idleT > IDLE_LOAF) {
        if (cat.getAction() !== 'loaf') {
          cat.setAction('loaf');
          setMood('sleepy', 0, 'idle');
          hooks.say('好無聊……來瞇一下好了。');
        }
      } else if (idleT > IDLE_SIT) {
        if (cat.getAction() !== 'sit') cat.setAction('sit');
      } else if (cat.getAction() !== 'land') {
        cat.setAction('move');
      }
    }

    if (moodTimer > 0) {
      moodTimer -= dt;
      if (moodTimer <= 0 && moodSource === 'temp') clearMood();
    }
  }

  function refill(dt) {
    stamina = Math.min(STAMINA_MAX, stamina + STAMINA_REFILL * dt);
    if (exhausted && stamina >= STAMINA_MAX) exhausted = false;
  }

  function update(dt, input) {
    if (drive) {
      // loafing on the driver's seat; the car does the moving
      refill(dt);
      drive.seat(pos);
      heading = drive.heading();
      if (moodTimer > 0) {
        moodTimer -= dt;
        if (moodTimer <= 0 && moodSource === 'temp') cat.setMood('smile');
      }
    } else {
      step(dt, input);
    }
    cat.object.position.copy(pos);
    cat.object.rotation.y = heading;
    if (drive?.tilt) {
      // lean with the vehicle (yaw, then pitch, then roll: same order as the vehicle's body)
      const [px, rz] = drive.tilt();
      cat.object.rotation.order = 'YXZ';
      cat.object.rotation.x = px;
      cat.object.rotation.z = rz;
    } else {
      cat.object.rotation.x = 0;
      cat.object.rotation.z = 0;
    }
  }

  // place the cat somewhere else instantly (elevator, getting out of the car)
  function teleport(p, h = heading) {
    pos.copy(p);
    vel.set(0, 0, 0);
    vy = 0;
    grounded = true;
    busy = null;
    heading = h;
    idleT = 0;
    clearMood();
    cat.setAction('move');
    cat.object.position.copy(pos);
    cat.object.rotation.set(0, heading, 0);
  }

  return {
    pos, update, rest, setMood, teleport, limits,
    // what the cat is doing on a rest spot right now ('sleep', 'play', ...), once settled
    restKind: () => (busy && busy.t >= 1 ? busy.kind || 'rest' : null),
    drive(d) {
      drive = d;
      busy = null;
      vel.set(0, 0, 0);
      cat.setAction(d.pose || 'loaf');
      setMood('smile', 0, 'drive');
    },
    stopDriving(p, h) { drive = null; teleport(p, h); },
    isDriving: () => !!drive,
    // is there room for the cat to stand here?
    isFree(p) {
      // (getting out up on a viaduct: only onto the deck, inside its parapets)
      if (p.y > 0.6 ? !world.deckAt?.(p.x, p.z, p.y, 1.5, -0.3) : world.blocked(p.x, p.z)) return false;
      for (const c of world.near(p.x, p.z, 3)) {
        if (!c.enabled || c.max.y <= p.y + STEP || c.min.y > p.y + HEIGHT) continue;
        if (overFootprint(p.x, p.z, RADIUS, c)) return false;
      }
      return true;
    },
    isBusy: () => !!busy,
    stamina: () => ({ value: stamina / STAMINA_MAX, exhausted }),
    isGrounded: () => grounded,
    wake() { idleT = 0; if (moodSource === 'idle') clearMood(); },
  };
}

function lerpAngle(a, b, k) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
}
