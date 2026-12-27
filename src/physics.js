// The bicycle, honestly: forces in newtons, speed in metres a second, energy in joules. No drawing in here, so Node can test it.
export const G = 9.81;
export const MODES = [
  { name: 'Off', support: 0, peak: 0 },
  { name: 'Eco', support: .6, peak: 200 },
  { name: 'Tour', support: 1.4, peak: 400 },
  { name: 'Turbo', support: 3.4, peak: 600 },
];
export const BIKE = {
  mass: 85 + 25,          // rider and bike, kg (the cow is a slim one)
  cda: .58,               // sitting up on a hybrid, m2
  air: 1.22,              // kg/m3
  crr: .009,              // tarmac; grass is far worse, see SURFACE
  wheel: .35,             // m
  torque: 85,             // the motor's most, Nm at the crank
  gearLow: .85,          // lowest gear: wheel turns per crank turn
  gearHigh: 3.6,          // highest gear
  battery: 500 * 3600,    // 500 Wh
  drain: 1 / .78,         // battery energy per joule at the wheel, losses in motor and electronics
  idle: 4,                // lights and display, W
  brake: 5.2,             // hardest braking, m/s2
};
export const SURFACE = { road: .009, path: .018, grass: .055, hedge: .5 };
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
/** UK law: the motor may help up to 25 km/h. Full help to 23.5, none from 25. */
export const assistFade = v => clamp((25 - v * 3.6) / 1.5);

export function newRide(charge = 1) { return { v: 0, battery: BIKE.battery * charge, rider: 0, motor: 0, cadence: 0, effort: 0, dist: 0, time: 0, moving: 0, climb: 0, used: 0, riderWork: 0, power: 0, gear: 1.6, vmax: 0, brake: 0 }; }

/** One small step. input: effort in watts the rider wants to give, brake 0..1, mode 0..3; ground: slope as rise over run along the way, crr */
export function step(r, input, ground, dt) {
  const B = BIKE, a = Math.atan(ground.slope), v = r.v;
  // legs do not switch on at once
  r.effort += (input.effort - r.effort) * Math.min(1, dt * 3.5); if (input.effort === 0 && r.effort < 2) r.effort = 0;
  r.brake += (input.brake - r.brake) * Math.min(1, dt * 7);
  // automatic gears aim for 75 turns a minute
  const turn = v / (2 * Math.PI * B.wheel); r.gear += (clamp(turn / 1.25, B.gearLow, B.gearHigh) - r.gear) * Math.min(1, dt * 3);
  const crank = turn / r.gear, spin = clamp((2.05 - crank) / .35);   // nobody pedals faster than about 120
  const pedalling = r.effort > 5 && r.brake < .15; r.cadence = pedalling ? Math.max(crank, .35) * 60 : 0;
  // at a crawl the push is limited by weight on the pedal, not by watts
  const legs = pedalling ? Math.min(r.effort / Math.max(v, .1), 75 * (r.effort / 120) ** .5 / (B.wheel * r.gear) * .98) * spin : 0;
  r.rider = legs * v;
  const m = MODES[input.mode], alive = r.battery > 0 ? clamp(r.battery / (B.battery * .02), .25, 1) : 0;
  let help = 0; if (pedalling && m.peak) help = Math.min(legs * m.support, m.peak / Math.max(v, .1), B.torque / (B.wheel * r.gear)) * assistFade(v) * alive * (r.battery > 0 ? 1 : 0);
  r.motor = help * v; r.push = legs + help;
  const drag = .5 * B.air * B.cda * v * v, roll = B.mass * G * Math.cos(a) * ground.crr, hill = B.mass * G * Math.sin(a), stop = r.brake * B.mass * B.brake;
  const hold = roll + stop, free = r.push - hill - drag;
  let f; if (v < .02 && Math.abs(free) <= hold) { f = 0; r.v = 0; } else { f = free - hold * (v > 0 ? 1 : 0); r.v = v + f / B.mass * dt; }
  // it never rolls backwards: a foot goes down
  if (r.v < 0) r.v = 0;
  const ds = (v + r.v) / 2 * dt; r.dist += ds; r.time += dt; if (r.v > .3) r.moving += dt; if (ground.slope > 0) r.climb += ds * Math.sin(a); r.vmax = Math.max(r.vmax, r.v);
  const e = Math.min(r.battery, (r.motor * B.drain + (m.peak ? B.idle : 0)) * dt); r.battery -= e; r.used += e; r.riderWork += r.rider * dt; r.power = r.rider + r.motor;
  return ds;
}

/** Fastest a bend can be taken: radius in metres, metres a second. 0.45 g sideways is a brisk rider on dry tarmac. */
export const bendSpeed = (radius, grip = .42) => Math.sqrt(grip * G * Math.max(radius, 1.5));
