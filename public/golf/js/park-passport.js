import { h } from './hud-roam.js';
import { PARK_PAVILIONS, pavilionPoint } from './simpson-pavilions.js';

const button = (text, onclick, primary = false) =>
  h('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), text, onclick });
export class ParkPassport {
  constructor(town) {
    this.town = town;
    this.stops = [];
    for (const b of town.r.course.buildings) {
      const p = b.pavilion;
      if (!p) continue;
      const [x, z] = pavilionPoint(p, ...p.stamp);
      const stop = {
        b,
        x,
        z,
        key: p.key,
        heading: Math.atan2(p.uz, p.ux),
        openAir: true,
        allowed: true,
      };
      this.stops.push(stop);
      town.doors[p.key] = stop;
    }
  }
  nearby(player) {
    return this.stops
      .filter((s) => Math.abs(s.x - player.x) < 3 && Math.abs(s.z - player.z) < 3)
      .map((s) => ({
        kind: 'shelter',
        id: s.key,
        x: s.x,
        z: s.z,
        reach: 1.8,
        label:
          this.town.task?.[0] === s.key
            ? 'Stamp the park passport'
            : 'Read ' + PARK_PAVILIONS[s.key] + ' sign',
      }));
  }
  sign(key) {
    const t = this.town,
      stop = t.doors[key],
      player = t.r.player;
    if (
      !stop?.openAir ||
      player.mode !== 'foot' ||
      Math.hypot(stop.x - player.x, stop.z - player.z) > 1.85
    )
      return;
    if (t.waypoint === key) t.waypoint = null;
    const task = t.task,
      ticket = t.state.active ? { ...t.state.active } : null;
    const content = [
      h('p', {
        text: 'Simpson Park has four picnic pavilions. The city hosts Chautauqua in the Park and a car show here.',
      }),
    ];
    if (ticket?.id === 'parkPassport') {
      content.push(
        h('p', {
          class: 'tg-status',
          role: 'status',
          text: Math.min(4, Math.max(0, ticket.stage - 1)) + ' of 4 stamps · ' + task[2],
        })
      );
      if (task[0] === key && task[1] === 'stamp')
        content.push(
          button(
            'Stamp passport',
            async () => {
              const result = await t.advance('job-step', {}, ticket);
              if (t.panel?.isConnected && result?.status === 'advanced') t.close();
            },
            true
          )
        );
    } else
      content.push(
        button('Town jobs', () => {
          t.guidePage = 'jobs';
          t.guide();
        })
      );
    content.push(button('Leave sign', () => t.close()));
    t.show(PARK_PAVILIONS[key], content, 'Simpson Park');
  }
}
