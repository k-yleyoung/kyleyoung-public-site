// Short, synchronized exhibition games. A play has the same result for everyone
// watching that channel, regardless of framerate or when the viewer tuned in.
const limit = (x) => Math.min(1, Math.max(0, x));
const progress = (x) => limit(x) ** 2 * (3 - 2 * limit(x));
const noise = (i) => {
  const x = Math.sin(i * 173.89 + 5.32) * 17383.32;
  return x - Math.floor(x);
};
export function gameDay(seconds, football) {
  const duration = football ? 11 : 8,
    plays = football ? 16 : 32;
  const serial = Math.floor(seconds / duration);
  const game = Math.floor(serial / plays) * plays;
  const play = serial - game;
  const elapsed = seconds - serial * duration;
  const t = elapsed / duration,
    side = play % 2,
    dir = side ? -1 : 1;
  const score = [0, 0];
  const points = (i) =>
    football ? (noise(i) < 0.32 ? 7 : 0) : noise(i) < 0.57 ? (noise(i + 111) < 0.38 ? 3 : 2) : 0;
  const result = points(serial);
  for (let k = 0; k < play; k++) score[k % 2] += points(game + k);
  if (t >= 0.82) score[side] += result;
  const quarter = 1 + Math.floor((4 * play) / plays);
  const left = Math.ceil(((quarter * plays) / 4 - play - t) * duration);
  const clock = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  const wing = noise(serial + 5) < 0.5 ? -1 : 1;
  const players = [];
  const blend = (a, b, p) => a + (b - a) * p;
  let ball, call;
  if (football) {
    // Red zone pass. Receivers break away, the line engages, then the
    // closest defender trails the catch into the end zone or closes for a stop.
    const line = 22 + noise(serial + 23) * 9;
    const move = progress((t - 0.1) / 0.67);
    const receiver = blend(line - 1, result ? 48 : 40, move);
    const rz = wing * (12 - 6 * progress((t - 0.3) / 0.48));
    const qb = line - 2 - 4 * progress((t - 0.08) / 0.3);
    for (let i = 0; i < 22; i++) {
      const j = i % 11,
        def = i >= 11;
      let x, z;
      if (j < 5) {
        x = line + (def ? 1 : -1) * (1.05 - 0.66 * progress((t - 0.09) / 0.15)) + 0.85 * move;
        z = (j - 2) * 1.63 + Math.sin(i * 13) * move;
      } else if (j === 5) {
        x = def ? line + 6 - move * 9 : qb;
        z = def ? 1.3 : 0;
      } else if (j === 6) {
        x = receiver + (def ? (result ? -1.8 : 1.1) * move + 2 * (1 - move) : 0);
        z = rz + (def ? 1.2 : 0);
      } else {
        x = line + (def ? 4 : -2) + move * (9 + 2.4 * (j - 7));
        z = wing * [-14, -6, 6, 17][j - 7] + (def ? 1 : -1) + move * Math.sin(i) * 2;
      }
      players.push({ x: x * dir, z, heading: ((def ? -1 : 1) * dir * Math.PI) / 2, team: def ? 1 - side : side });
    }
    const pass = limit((t - 0.36) / 0.31);
    ball = [dir * blend(qb, receiver, pass), 1.45 + 19 * pass * (1 - pass), rz * pass];
    call =
      t < 0.1
        ? 'Red zone'
        : t < 0.36
          ? 'Drop back'
          : t < 0.67
            ? 'Pass in the air'
            : t < 0.82
              ? 'Complete'
              : result
                ? 'Touchdown + PAT'
                : 'Stopped short';
  } else {
    const advance = progress(t / 0.59),
      rise = limit((t - 0.62) / 0.2);
    const distance = result === 3 ? 7.45 : 4.7;
    for (let i = 0; i < 10; i++) {
      const j = i % 5,
        def = i >= 5;
      const x = blend(-9 + j * 0.85, [12.4 - distance, 10, 8.9, 11, 6.9][j], advance);
      const z = wing * [1.4, -4.7, 4.95, -1.9, -2.1][j] + Math.sin(i * 6.2 + t * 7) * 0.7;
      players.push({
        x: dir * (x + (def ? 1.35 : 0)),
        z: z + (def ? 0.6 : 0),
        heading: ((def ? -1 : 1) * dir * Math.PI) / 2,
        team: def ? 1 - side : side,
        y: j === 0 ? 0.38 * Math.sin(Math.PI * limit((t - 0.55 - (def ? 0.025 : 0)) / 0.21)) : 0,
      });
    }
    const shooter = players[0];
    const fall = limit((t - 0.82) / 0.14);
    ball = [
      blend(shooter.x + dir * 0.35, dir * (result ? 12.4 : 12.07), rise) - dir * fall * (result ? 0.1 : 2.6),
      t < 0.55
        ? 0.16 + Math.abs(Math.sin(elapsed * 7.4)) * 1.03
        : t < 0.62
          ? 1 + progress((t - 0.55) / 0.07)
          : blend(2, 3.05, rise) +
            10 * rise * (1 - rise) -
            (result ? 2.92 * fall ** 2 : 1.75 * fall ** 2 - 0.21 * fall),
      shooter.z * (1 - rise) + wing * fall * 0.42,
    ];
    call = t < 0.55 ? 'Fast break' : t < 0.82 ? 'Jump shot' : result ? 'Basket +' + result : 'Off the rim';
  }
  return { players, ball, score, call, clock, quarter, side, play, result };
}
