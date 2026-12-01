import { React } from "../react";
import { holidayPolicy, type HolidaySettings } from "./model";
import { SNOW_CAP_HEIGHT, snowCapPaths } from "./snow-cap";
import "./holidays.css";
import { subscribeAnimationFrames } from "../characters/scheduler";
import { readLiquidContour } from "../characters/liquid-contour";
import { paintGarland } from "./garland-paint";

export function useHolidayClock() {
  const [date, setDate] = React.useState(() => new Date());
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const now = new Date();
      setDate(now);
      const next = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
      );
      timer = setTimeout(
        tick,
        Math.max(1000, next.getTime() - now.getTime() + 50),
      );
    };
    tick();
    const resume = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        tick();
      }
    };
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);
  return date;
}
export function useReducedMotion() {
  const [reduced, setReduced] = React.useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  React.useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)"),
      change = () => setReduced(media.matches);
    media.addEventListener("change", change);
    change();
    return () => media.removeEventListener("change", change);
  }, []);
  return reduced;
}
interface Flake {
  x: number;
  y: number;
  r: number;
  v: number;
  phase: number;
  side?: boolean;
}
const finiteLevel = (value: number) =>
  Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
const CANVAS_TOP_INSET = 8;
export function HolidayEffects({
  settings,
  width: targetWidth,
  height: targetHeight,
  capsule,
  visible,
  musicLevel = 0,
  readMusicLevel,
  still = false,
  falling = true,
}: {
  settings: HolidaySettings;
  width: number;
  height: number;
  capsule: boolean;
  visible: boolean;
  musicLevel?: number;
  readMusicLevel?: () => number;
  still?: boolean;
  falling?: boolean;
}) {
  const date = useHolidayClock(),
    systemReduced = useReducedMotion();
  const reducedMotion =
    still ||
    settings.reducedMotion === "reduce" ||
    (settings.reducedMotion !== "full" && systemReduced);
  const selection = holidayPolicy(settings, {
    date,
    visible,
    capsule,
    reducedMotion,
  });
  const policy = { ...selection, fall: selection.fall && falling };
  const hasEffects = policy.fall || policy.cap || policy.garland !== "off";
  const container = React.useRef<HTMLDivElement>(null);
  const measured = React.useRef<{ width: number; height: number } | null>(null);
  const live = React.useRef({
    width: targetWidth,
    height: targetHeight,
    policy,
    musicLevel,
    readMusicLevel,
  });
  live.current = {
    width: measured.current?.width ?? targetWidth,
    height: measured.current?.height ?? targetHeight,
    policy,
    musicLevel,
    readMusicLevel,
  };
  const canvas = React.useRef<HTMLCanvasElement>(null),
    capSvg = React.useRef<SVGSVGElement>(null),
    cap = React.useRef<SVGPathElement>(null),
    capShadow = React.useRef<SVGPathElement>(null),
    capRim = React.useRef<SVGPathElement>(null),
    capGrain = React.useRef<SVGPathElement>(null),
    capIce = React.useRef<SVGPathElement>(null);
  const snowId = React.useId();
  const resizingUntilRef = React.useRef(0);
  const repaint = React.useRef(() => {});
  const wakeRef = React.useRef(() => {});
  const ownerSizeRef = React.useRef<{ width: number; height: number } | null>(null);
  React.useLayoutEffect(() => {
    const parent = container.current?.parentElement;
    if (!parent || !policy.active) return;
    const owner = container.current?.closest("[data-island]") as HTMLElement | null;
    // Track animated pill dimensions via ref without triggering 60fps React re-renders.
    const measureOwner = () => {
      if (!owner) return;
      const style = getComputedStyle(owner);
      const ow = parseFloat(style.width) || owner.offsetWidth;
      const oh = parseFloat(style.height) || owner.offsetHeight;
      if (ow > 0 && oh > 0) ownerSizeRef.current = { width: ow, height: oh };
    };
    const syncSize = (w: number, h: number) => {
      if (!(w > 0 && h > 0)) return;
      measured.current = { width: w, height: h };
      live.current.width = w;
      live.current.height = h;
      measureOwner();
      resizingUntilRef.current = performance.now() + 450;
      wakeRef.current();
      const current = live.current.policy;
      if (reducedMotion || (!current.fall && current.garland === "off")) repaint.current();
    };
    measureOwner();
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === owner) measureOwner();
        if (entry.target === parent) syncSize(entry.contentRect.width, entry.contentRect.height);
      }
    });
    observer.observe(parent);
    if (owner && owner !== parent) observer.observe(owner);
    return () => {
      observer.disconnect();
      measured.current = null;
      ownerSizeRef.current = null;
    };
  }, [policy.active, reducedMotion]);
  React.useLayoutEffect(() => { if(reducedMotion) repaint.current(); }, [targetWidth,targetHeight,reducedMotion]);
  React.useEffect(() => {
    const node = canvas.current,
      context = node?.getContext("2d");
    if (!node || !context) return;
    let stop = () => {},
      last = 0,
      rendered = 0,
      oldWidth = live.current.width,
      oldHeight = live.current.height,
      smallSince = 0,
      backingCssW = 0,
      backingCssH = 0,
      backingScale = 0,
      music = 0,
      beat = 0, beatArmed = true,
      peak = 0.005,
      capGeometry = "";
    const owner = container.current?.closest("[data-island]") as HTMLElement | null;
    let flakes: Flake[] = [];
    const create = (w: number, y: number): Flake => ({
      x: 4 + Math.random() * Math.max(1, w - 8),
      y,
      r: 0.8 + Math.random() * 1.8,
      v: 13 + Math.random() * 22,
      phase: Math.random() * 6.28,
    });
    const draw = (now: number, force=false) => {
      if (document.hidden) {
        last = 0;
        return;
      }
      const profile = owner ? readLiquidContour(owner) : undefined;
      let w = live.current.width;
      let h = live.current.height;
      if (profile) {
        w = profile.width;
        h = profile.height;
      } else if (owner) {
        // Use pre-transform CSS layout dimensions cached from ResizeObserver instead
        // of reading getComputedStyle() on every animation frame.
        let cached = ownerSizeRef.current;
        if (!cached) {
          const style = getComputedStyle(owner);
          const ow = parseFloat(style.width) || owner.offsetWidth;
          const oh = parseFloat(style.height) || owner.offsetHeight;
          if (ow > 0 && oh > 0) cached = ownerSizeRef.current = { width: ow, height: oh };
        }
        if (cached) {
          w = cached.width;
          h = cached.height;
        }
      }
      const sizeChanged = Math.abs(w - oldWidth) > 0.2 || Math.abs(h - oldHeight) > 0.2;
      if (sizeChanged) resizingUntilRef.current = now + 450;
      const activeResize = now < resizingUntilRef.current;
      if (!force && !activeResize && now - rendered < 28) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      rendered = now;
      const {
        policy: p,
        musicLevel: storedLevel,
        readMusicLevel: readLevel,
      } = live.current;
      const level=readLevel?.() ?? storedLevel;
      const scale = Math.min(2, window.devicePixelRatio || 1),
        bottom = p.fall ? 90 : p.garland !== "off" ? 48 : 8;
      const neededW = Math.ceil(w + 32),
        neededH = Math.ceil(h + bottom + 10 + CANVAS_TOP_INSET);
      // Size tightly to the active pill so folded idle state composites an ~8x smaller
      // GPU surface than the expanded panel; only shrink after 2.5s of settled idle so
      // spring open/close animations never reallocate mid-motion.
      const quantW = Math.max(128, Math.ceil(neededW / 64) * 64);
      const quantH = Math.max(96, Math.ceil(neededH / 64) * 64);
      let nextCssW = Math.max(backingCssW, quantW);
      let nextCssH = Math.max(backingCssH, quantH);
      if (!activeResize && backingCssW * backingCssH > quantW * quantH * 2) {
        if (!smallSince) smallSince = now;
        else if (now - smallSince > 2500) {
          nextCssW = quantW;
          nextCssH = quantH;
          smallSince = 0;
        }
      } else {
        smallSince = 0;
      }
      if (nextCssW !== backingCssW || nextCssH !== backingCssH || scale !== backingScale) {
        backingCssW = nextCssW;
        backingCssH = nextCssH;
        backingScale = scale;
        node.width = Math.ceil(backingCssW * scale);
        node.height = Math.ceil(backingCssH * scale);
        node.style.width = `${backingCssW}px`;
        node.style.height = `${backingCssH}px`;
      }
      // The backing store can outlive a resize. Waves and lamp halos painted
      // outside the next frame's contour must be cleared along with the pill.
      context.resetTransform();
      context.clearRect(0, 0, node.width, node.height);
      context.setTransform(scale, 0, 0, scale, 16 * scale, CANVAS_TOP_INSET * scale);
      if (capSvg.current && p.cap) {
        const snowWidth = Math.round(w * 2) / 2;
        const corner = parseFloat(owner?.style.borderTopLeftRadius ?? "") || Math.min(h / 2, h > 60 ? 32 : 26);
        const measuredCorner = Math.round(corner * 2) / 2;
        const withGarland = p.garland !== "off";
        const geometry = `${snowWidth}:${measuredCorner}:${p.density}:${withGarland}`;
        if (capGeometry !== geometry) {
          capGeometry = geometry;
          const paths = snowCapPaths(snowWidth, measuredCorner, p.density, withGarland);
          capSvg.current.setAttribute("width", String(snowWidth));
          capSvg.current.setAttribute("viewBox", `0 0 ${snowWidth} ${SNOW_CAP_HEIGHT}`);
          cap.current?.setAttribute("d", paths.body);
          capShadow.current?.setAttribute("d", paths.body);
          capRim.current?.setAttribute("d", paths.rim);
          capGrain.current?.setAttribute("d", paths.grain);
          capIce.current?.setAttribute("d", paths.ice);
        }
      }
      if (p.fall) {
        const wanted = Math.round((w / 18) * p.density);
        if (flakes.length > wanted + 24) flakes = flakes.slice(0, wanted + 24);
        while (flakes.length < wanted)
          flakes.push(create(w, h + 8 + Math.random() * 75));
        if (p.cap && w < oldWidth - 5) {
          for (
            let i = 0;
            i < Math.min(16, Math.round((oldWidth - w) / 10));
            i++
          )
            flakes.push({
              ...create(w, 5),
              x: i % 2 ? Math.max(4, w - 4) : 4,
              side: true,
            });
        }
        for (let i = flakes.length - 1; i >= 0; i--) {
          const flake = flakes[i];
          flake.y += flake.v * dt;
          if (flake.y > h + 90) {
            if (flake.side) {
              flakes.splice(i, 1);
              continue;
            }
            flakes[i] = create(w, h + 8);
            continue;
          }
          flake.x = Math.max(3, Math.min(w - 3, flake.x));
          const alpha = Math.max(0, 1 - Math.max(0, flake.y - h) / 90) * 0.65;
          context.beginPath();
          context.arc(
            flake.x + Math.sin(now * 0.0004 + flake.phase) * 2,
            flake.y,
            flake.r,
            0,
            Math.PI * 2,
          );
          context.fillStyle = `rgba(239,247,255,${alpha})`;
          context.fill();
        }
      } else flakes = [];
      oldWidth = w;
      oldHeight = h;
      peak = Math.max(0.005, finiteLevel(level), peak * Math.exp(-dt / 0.8));
      music +=
        (Math.min(1, finiteLevel(level) / peak) - music) * Math.min(1, dt * 10);
      if (music < .4) beatArmed = true;
      if (beatArmed && music > .72) { beat++; beatArmed = false; }
      if (p.garland !== "off")
        paintGarland(
          context,
          w,
          h,
          capsule,
          profile,
          p.garland,
          now,
          music,
          !p.animateGarland,
          scale,
          owner ? parseFloat(owner.style.borderBottomLeftRadius) || undefined : undefined,
          beat,
          p.cap,
        );
    };
    repaint.current=()=>draw(performance.now(),true);
    draw(performance.now(),true);
    if (policy.active && !reducedMotion && (policy.fall || policy.animateGarland && policy.garland !== "off")) {
      const sub = subscribeAnimationFrames(draw, () => {
        if (performance.now() < resizingUntilRef.current) return 0;
        const p = live.current.policy;
        if (!p.fall && music < 0.04) return 45;
        return 33;
      });
      stop = sub;
      wakeRef.current = sub.refresh;
    }
    return () => {
      stop();
      wakeRef.current = () => {};
      repaint.current=()=>{};
      context.clearRect(0, 0, node.width, node.height);
    };
  }, [
    policy.active,
    reducedMotion,
    hasEffects,
    policy.cap,
    policy.density,
    policy.fall,
    policy.garland,
    capsule,
  ]);
  if (!policy.active) return null;
  return (
    <div
      ref={container}
      data-holiday-effects
      data-snow-bottom={selection.fall ? 90 : selection.garland !== "off" ? 48 : 8}
      className="wi-holiday-effects"
      aria-hidden="true"
    >
      <canvas
        ref={canvas}
        data-garland={policy.garland !== "off" ? policy.garland : undefined}
        data-top-garland={capsule && policy.garland !== "off" ? true : undefined}
        style={{
          left: -16,
          top: -CANVAS_TOP_INSET,
        }}
      />
      {policy.cap && (
        <svg ref={capSvg} height={SNOW_CAP_HEIGHT} className="wi-snow-cap">
          <defs>
            <linearGradient id={`${snowId}-snow`} x1="0" y1="-5" x2="0" y2="33" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#fffdf9" />
              <stop offset=".26" stopColor="#f0f7ff" />
              <stop offset=".53" stopColor="#becfe4" />
              <stop offset=".82" stopColor="#96aecb" />
              <stop offset="1" stopColor="#6d8eaf" />
            </linearGradient>
          </defs>
          <path ref={capShadow} transform="translate(0 1.3)" fill="#1a2f49" opacity=".47" />
          <path ref={cap} data-snow-cap fill={`url(#${snowId}-snow)`} stroke="#b4c9df" strokeWidth=".5" strokeLinejoin="round" />
          <path ref={capRim} fill="none" stroke="white" strokeWidth=".85" strokeLinecap="round" opacity=".57" />
          <path ref={capIce} fill="none" stroke="#92afce" strokeWidth="1.05" strokeLinecap="round" opacity=".38" />
          <path ref={capGrain} fill="none" stroke="#fffdf8" strokeWidth="1" strokeLinecap="round" opacity=".58" />
        </svg>
      )}
    </div>
  );
}
