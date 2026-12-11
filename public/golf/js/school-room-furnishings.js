const charcoal = '#313536';

export function lunchTable(room, x, z, length = 3.45, laminate = '#dddcd4') {
  room.shadow(x, z, length + 0.85, 2.25);
  room.box([length, 0.07, 0.78], [x, 0.74, z], '#222527');
  room.box([length - 0.04, 0.037, 0.743], [x, 0.775, z], laminate);
  for (const side of [-1, 1]) {
    const bench = z + side * 0.66;
    room.box([length - 0.05, 0.066, 0.295], [x, 0.426, bench], '#25282a');
    room.box([length - 0.105, 0.034, 0.262], [x, 0.459, bench], laminate);
    for (const end of [-1, 1]) {
      const leg = x + end * (length / 2 - 0.24);
      room.rod([leg, 0.07, bench], [leg, 0.395, bench], 0.021, charcoal);
      room.rod([leg, 0.07, bench], [leg - end * 0.17, 0.66, z + 0.06 * side], 0.026, charcoal);
      room.rod([leg - end * 0.5, 0.065, bench], [leg + end * 0.12, 0.065, bench], 0.018, '#333635');
      room.round([0.055, 0.055, 0.031], [leg, 0.057, bench], '#181918');
    }
  }
  room.rod([x - length * 0.44, 0.65, z], [x + length * 0.44, 0.65, z], 0.021, charcoal);
  room.box([0.012, 0.001, 0.74], [x, 0.794, z], '#a8a8a1');
}

export function desk(room, x, z, width, depth, height = 0.74, top = '#c39a65', legs = '#697174') {
  room.box([width, 0.044, depth], [x, height - 0.022, z], top);
  room.box([width - 0.06, 0.035, depth - 0.06], [x, height - 0.054, z], '#786249');
  for (const dx of [-width / 2 + 0.12, width / 2 - 0.12]) {
    for (const dz of [-depth / 2 + 0.11, depth / 2 - 0.11]) {
      room.rod([x + dx, 0.06, z + dz], [x + dx, height - 0.045, z + dz], 0.022, legs);
      room.box([0.075, 0.047, 0.065], [x + dx, 0.031, z + dz], '#323432');
    }
  }
}

export function stackChair(room, x, z, yaw, color = '#3d4243', y = 0, scale = 1) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const at = (dx, dy, dz) => [x + scale * (dx * cos + dz * sin), y + scale * dy, z + scale * (-dx * sin + dz * cos)];
  const chairBox = (width, height, depth, position, paint, pitch = 0) => {
    room.box([width * scale, height * scale, depth * scale], at(...position), paint, [pitch, yaw, 0]);
  };
  chairBox(0.42, 0.052, 0.4, [0, 0.46, 0], color);
  chairBox(0.41, 0.255, 0.042, [0, 0.695, 0.195], color, 0.16);
  for (const side of [-1, 1]) {
    room.rod(at(side * 0.172, 0.06, -0.201), at(side * 0.15, 0.45, -0.133), 0.013, '#4c4d4c');
    room.rod(at(side * 0.181, 0.06, 0.208), at(side * 0.15, 0.75, 0.172), 0.013, '#4c4d4c');
    room.rod(at(side * 0.153, 0.45, -0.15), at(side * 0.151, 0.43, 0.18), 0.013, '#4c4d4c');
  }
}

export function shelfCabinet(room, x, z, width, height, depth, doors, paint = '#b49670', counter = '#d9cabc') {
  room.box([width, height - 0.075, depth], [x, height / 2, z], paint);
  room.box([width - 0.06, 0.075, depth - 0.05], [x, 0.04, z - 0.015], '#554a3d');
  room.box([width + 0.05, 0.062, depth + 0.054], [x, height - 0.02, z], counter);
  const leaf = width / doors;
  for (let i = 0; i < doors; i++) {
    const dx = x + (i + 0.5) * leaf - width / 2;
    const front = z + depth / 2;
    room.box([leaf - 0.023, height - 0.17, 0.023], [dx, height / 2 + 0.008, front], paint);
    room.box([Math.min(leaf * 0.32, 0.141), 0.021, 0.026], [dx, height - 0.18, front + 0.022], '#585855');
  }
}

export function tray(room, x, y, z, color = '#63838a') {
  room.box([0.34, 0.023, 0.26], [x, y, z], color);
  for (const sign of [-1, 1]) {
    room.box([0.012, 0.022, 0.26], [x + sign * 0.162, y + 0.013, z], color);
    room.box([0.33, 0.021, 0.01], [x, y + 0.012, z + sign * 0.123], color);
  }
}
