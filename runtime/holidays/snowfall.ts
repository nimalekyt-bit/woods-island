interface SnowFrame {
  left: number;
  top: number;
  width: number;
  height: number;
  scale: number;
  below: number;
  density: number;
  emit: boolean;
  cap: boolean;
  bottomAt: (x: number) => number;
}

interface Flake {
  x: number;
  y: number;
  radius: number;
  speed: number;
  drift: number;
  age: number;
  life: number;
  opacity: number;
  shoulder: boolean;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Spawn in the pill's coordinates, then fall in the viewport's coordinates. */
export function createLocalSnow(random = Math.random) {
  const flakes: Flake[] = [];
  let previous: SnowFrame | undefined;
  let spawnCredit = 0, lostWidth = 0, shedSide = 1;

  const spawn = (x: number, y: number, shoulder: boolean, side = 0): Flake => {
    const speed = 20 + random() * 22;
    return {
      x, y, speed, shoulder, radius: 0.65 + random() * 1.55,
      drift: side * (4 + 4 * random()) + (random() - .5) * 6,
      age: 0, life: shoulder ? .9 + random() * .55 : Math.min(4, 79 / speed), opacity: 0,
    };
  };

  function step(frame: SnowFrame, dt: number): readonly Flake[] {
    const { width, height, below, emit, cap, density, bottomAt } = frame;
    const land = (seed: boolean) => {
      if (below < 32) {
        const side = random() < .5 ? -1 : 1;
        const x = side < 0 ? -2 : width + 2;
        flakes.push(spawn(x, 5 + random() * Math.min(height * .63, seed ? 40 : 18), true, side));
      } else {
        const pad = Math.min(5, width / 4);
        const x = pad + random() * (width - pad * 2);
        const flake = spawn(x, bottomAt(x) + 3 + (seed ? random() * Math.min(below, 55) : 0), false);
        if (seed) flake.age = .12 + random() * .32;
        flakes.push(flake);
      }
    };

    if (previous) {
      const x = (previous.left - frame.left) / frame.scale;
      const y = (previous.top - frame.top) / frame.scale;
      const zoom = previous.scale / frame.scale;
      for (const flake of flakes) {
        flake.x = flake.x * zoom + x;
        flake.y = flake.y * zoom + y;
      }
      if (emit && cap) {
        const delta = previous.width - width;
        lostWidth = delta > 0.3 ? lostWidth + delta : Math.max(0, lostWidth - dt * 90);
        if (lostWidth >= 32 && flakes.length < 78) {
          lostWidth -= 32;
          const oldX = shedSide < 0 ? 2 : previous.width - 2;
          flakes.push(spawn(oldX * zoom + x, Math.max(4, 19 * zoom + y), true, shedSide));
          shedSide = -shedSide;
        }
      } else lostWidth = 0;
    }

    if (emit) {
      const target = Math.min(64, Math.max(3, (width / 18) * density));
      if (!previous?.emit && !flakes.length) {
        for (let i = 0; i < Math.min(14, Math.ceil(target / 2)); i++) land(true);
      }
      spawnCredit = Math.min(3, spawnCredit + dt * target / 2.5);
      while (spawnCredit >= 1 && flakes.length < 72) {
        spawnCredit--;
        land(false);
      }
    } else spawnCredit = 0;

    let remaining = 0;
    for (const flake of flakes) {
      flake.age += dt;
      flake.x += flake.drift * dt;
      flake.y += flake.speed * dt;
      const bottom = Math.min(height + below, bottomAt(flake.x) + 90);
      if (flake.age >= flake.life || flake.y > bottom || flake.x < -16 || flake.x > width + 16) continue;
      const shoulder = flake.shoulder && (flake.x < 10 || flake.x > width - 10);
      const covered = !shoulder && flake.x > 0 && flake.x < width && flake.y < bottomAt(flake.x) - 1;
      const fade = Math.min(clamp(flake.age / .22), clamp((flake.life - flake.age) / .62),
        clamp((bottom - flake.y) / 14), clamp((flake.x + 16) / 9), clamp((width + 16 - flake.x) / 9));
      flake.opacity = (covered ? 0 : .63) * fade;
      flakes[remaining++] = flake;
    }
    flakes.length = remaining;
    previous = frame;
    return flakes;
  }

  return { step, hasFlakes: () => flakes.length > 0 };
}
