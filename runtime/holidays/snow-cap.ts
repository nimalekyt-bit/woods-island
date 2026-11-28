interface Point { x: number; y: number }

export const SNOW_CAP_HEIGHT = 46;
const PILL_TOP = 7;

function smooth(points: Point[], move = true) {
  const coordinate = (point: Point) => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  let path = `${move ? 'M' : 'L'}${coordinate(points[0])}`;
  for (let i = 1; i < points.length; i++) {
    const start = points[i - 1], end = points[i];
    const previous = points[i - 2] ?? start;
    const next = points[i + 1] ?? end;
    const control = (at: Point, from: Point, to: Point) => ({
      x: Math.max(Math.min(start.x,end.x),Math.min(Math.max(start.x,end.x),at.x+(to.x-from.x)/6)),
      y: Math.max(Math.min(start.y,end.y),Math.min(Math.max(start.y,end.y),at.y+(to.y-from.y)/6)),
    });
    path += ` C${coordinate(control(start,previous,end))} ${coordinate(control(end,next,start))} ${coordinate(end)}`;
  }
  return path;
}

/** Packed snow follows the top shoulders. The profile stays still while the light moves. */
export function snowCapPaths(width: number, corner: number, density: number, garland: boolean) {
  const w = Math.max(20, Number.isFinite(width) ? width : 20);
  const radius = Math.max(2, Math.min(Number.isFinite(corner) ? corner : 12, w * .4, 32));
  const depth = Math.max(.83, Math.min(1.15, Number.isFinite(density) ? Math.sqrt(density) : 1));
  const crests = [7.9,10.2,7.4,8.6,10.5,7.5,8.9,7.0,9.9,8.1,9.2];
  const lips = [3.6,6.1,4.1,6.8,3.7,5.4,4.4,7.4,4.3,5.1,3.9];
  const count = Math.max(5, Math.min(18, Math.round((w - radius * 2) / 32)));
  const outer: Point[] = [], inner: Point[] = [];
  const rise = (crest: number) => Math.min(11.9, crest * depth - (garland ? 1.25 : 0));
  const shoulder = (side: 'left' | 'right') => {
    const rows = [0,.12,.26,.42,.59,.77,1].map(t => {
      const angle = t * Math.PI / 2;
      const nx = Math.cos(angle), ny = Math.sin(angle);
      const x = radius - radius * nx, y = PILL_TOP + radius * (1 - ny);
      const taper = Math.pow(t, .83);
      const bank = rise(side === 'left' ? 7.4 : 8.8) * taper;
      const lip = (side === 'left' ? 5.7 : 4.6) * depth * taper;
      const toSide = (position: number) => side === 'left' ? position : w - position;
      return {
        top: {x:toSide(Math.max(-1.65,x - nx * bank)),y:y - ny * bank},
        bottom: {x:toSide(x + nx * lip),y:y + ny * lip},
      };
    });
    for (const pair of side === 'left' ? rows : rows.reverse()) {
      outer.push(pair.top);
      inner.push(pair.bottom);
    }
  };
  shoulder('left');
  for (let i = 1; i < count; i++) {
    const x = radius + (w - radius * 2) * i / count;
    outer.push({x,y:PILL_TOP - rise(crests[(i-1) % crests.length])});
    inner.push({x,y:PILL_TOP + lips[(i-1) % lips.length] * depth});
  }
  shoulder('right');
  const surface = (amount: number) => outer.map(({x,y},i) => ({
    x:x+(inner[i].x-x)*amount,y:y+(inner[i].y-y)*amount,
  }));
  const rim = surface(.18).slice(2,-2);
  const grain = surface(.34).slice(3,-3).map(({x,y},index) => {
    const offset = ((index * 5) % 7) - 3;
    return `M${(x+offset).toFixed(2)} ${y.toFixed(2)} h${index % 3 === 0 ? 2.1 : .9}`;
  }).join(' ');
  const ice = smooth(surface(.72).slice(6,-6));
  return {
    body: `${smooth(outer)} ${smooth(inner.reverse(), false)} Z`,
    rim: smooth(rim),
    grain,
    ice,
  };
}
