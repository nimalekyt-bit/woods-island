import { React } from "../react";
import { holidayPolicy, type HolidaySettings } from "./model";
import { SNOW_CAP_HEIGHT, SNOW_PILL_TOP, sideSnowCapPaths, snowCapPaths, snowCrownOffsets } from "./snow-cap";
import { createLocalSnow } from "./snowfall";
import "./holidays.css";
import { subscribeAnimationFrames } from "../characters/scheduler";
import { contourY, observeLiquidContour, readLiquidContour, type LiquidContour } from "../characters/liquid-contour";
import { liquidAxis, liquidBottomAt } from "../characters/liquid-geometry";
import type { OpeningDirection } from "../island/placement";
import { paintGarland, paintPerimeterGarland } from "./garland-paint";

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
const finiteLevel = (value: number) =>
  Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
const CANVAS_TOP_INSET = 8;
const CANVAS_SIDE_INSET = 16;
export function HolidayEffects({
  settings,
  width: targetWidth,
  height: targetHeight,
  capsule,
  capOnEdge = false,
  visible,
  musicLevel = 0,
  readMusicLevel,
  still = false,
  falling = true,
  garlandDirection = 'down',
  flush = false,
}: {
  settings: HolidaySettings;
  width: number;
  height: number;
  capsule: boolean;
  capOnEdge?: boolean;
  visible: boolean;
  musicLevel?: number;
  readMusicLevel?: () => number;
  still?: boolean;
  falling?: boolean;
  garlandDirection?: OpeningDirection;
  flush?: boolean;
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
    capsule: capsule || capOnEdge,
    reducedMotion,
  });
  const policy = { ...selection, fall: selection.fall && falling };
  const needsCanvas = selection.fall || policy.garland !== "off";
  const animateCanvas = !reducedMotion && needsCanvas;
  const lightDirection = garlandDirection;
  const glowRoom = policy.garland === 'off' ? 0 : 56;
  const leftPad = CANVAS_SIDE_INSET + (lightDirection === 'left' ? glowRoom : 0);
  const rightPad = CANVAS_SIDE_INSET + (lightDirection === 'right' ? glowRoom : 0);
  const topPad = CANVAS_TOP_INSET + (lightDirection === 'up' ? glowRoom : 0);
  const container = React.useRef<HTMLDivElement>(null);
  const measured = React.useRef<{ width: number; height: number } | null>(null);
  const live = React.useRef({
    width: targetWidth,
    height: targetHeight,
    targetWidth,
    targetHeight,
    policy,
    musicLevel,
    readMusicLevel,
  });
  live.current = {
    width: measured.current?.width ?? targetWidth,
    height: measured.current?.height ?? targetHeight,
    targetWidth,
    targetHeight,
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
    const saveOwnerSize = (width: number, height: number) => {
      if (width > 0 && height > 0) ownerSizeRef.current = { width, height };
    };
    const measureOwner = () => {
      if (!owner) return;
      const style = getComputedStyle(owner);
      saveOwnerSize(parseFloat(style.width) || owner.offsetWidth, parseFloat(style.height) || owner.offsetHeight);
    };
    const syncSize = (w: number, h: number) => {
      if (!(w > 0 && h > 0)) return;
      measured.current = { width: w, height: h };
      live.current.width = w;
      live.current.height = h;
      resizingUntilRef.current = performance.now() + 450;
      wakeRef.current();
      const current = live.current.policy;
      if (reducedMotion || (!current.fall && current.garland === "off")) repaint.current();
    };
    measureOwner();
    const observer = new ResizeObserver((entries) => {
      let parentSize: DOMRectReadOnly | undefined;
      for (const entry of entries) {
        if (entry.target === owner) {
          const size = entry.borderBoxSize?.[0];
          if (size) saveOwnerSize(size.inlineSize, size.blockSize);
          else measureOwner();
        }
        if (entry.target === parent) parentSize = entry.contentRect;
      }
      if (parentSize) syncSize(parentSize.width, parentSize.height);
    });
    observer.observe(parent);
    if (owner && owner !== parent) observer.observe(owner);
    // A radius setting can change the outline without resizing the pill.
    const readCorners = () => owner
      ? [owner.style.borderTopLeftRadius, owner.style.borderTopRightRadius,
        owner.style.borderBottomLeftRadius, owner.style.borderBottomRightRadius].join(':') : '';
    let corners = readCorners();
    const cornerObserver = owner && !animateCanvas && (policy.cap || needsCanvas)
      ? new MutationObserver(() => {
        const next = readCorners();
        if (next === corners) return;
        corners = next;
        repaint.current();
      }) : undefined;
    if (owner && cornerObserver) cornerObserver.observe(owner, { attributes: true, attributeFilter: ['style'] });
    return () => {
      observer.disconnect();
      cornerObserver?.disconnect();
      measured.current = null;
      ownerSizeRef.current = null;
    };
  }, [policy.active, policy.cap, reducedMotion, needsCanvas, animateCanvas]);
  React.useLayoutEffect(() => {
    if (reducedMotion) repaint.current();
    else wakeRef.current();
  }, [targetWidth, targetHeight, reducedMotion, falling, policy.density]);
  React.useEffect(() => {
    const node = canvas.current,
      context = node?.getContext("2d");
    if (!context && !capSvg.current) return;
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
      capGeometry = "",
      paintedRadius: number | undefined,
      lastContourDraw = -Infinity;
    const owner = container.current?.closest("[data-island]") as HTMLElement | null;
    const snow = createLocalSnow();
    const lateral = lightDirection === 'left' || lightDirection === 'right';
    const paintCap = (width: number, height: number, profile?: LiquidContour) => {
      const p = live.current.policy;
      if (!capSvg.current || !p.cap) return;
      const w = Math.round(width * 2) / 2;
      const sw = Math.max(20, w);
      const corner = profile?.radius ??
        (parseFloat(owner?.style.borderTopLeftRadius ?? '') || Math.min(height / 2, height > 60 ? 32 : 26));
      const radius = Math.round(corner * 2) / 2;
      const topRadius = (key: 'borderTopLeftRadius' | 'borderTopRightRadius', flat: boolean) => {
        const actual = parseFloat(owner?.style[key] ?? '');
        return Number.isFinite(actual) ? Math.round(actual * 2) / 2 : flat ? 0 : radius;
      };
      const left = lateral ? topRadius('borderTopLeftRadius', !capsule && lightDirection === 'right') : radius;
      const right = lateral ? topRadius('borderTopRightRadius', !capsule && lightDirection === 'left') : radius;
      const withGarland = p.garland !== 'off' && !lateral;
      const offsets = snowCrownOffsets(profile, sw, height, radius);
      const geometry = `${sw}:${left}:${right}:${p.density}:${withGarland}:${offsets.join(',')}`;
      if (capGeometry !== geometry) {
        capGeometry = geometry;
        const wall = capsule ? undefined : lightDirection === 'left' ? 'right' : 'left';
        const paths = lateral ? sideSnowCapPaths(sw, left, right, p.density, wall)
          : snowCapPaths(sw, radius, p.density, withGarland, offsets);
        capSvg.current.setAttribute('viewBox', `0 0 ${sw} ${SNOW_CAP_HEIGHT}`);
        cap.current?.setAttribute('d', paths.body);
        capShadow.current?.setAttribute('d', paths.body);
        capRim.current?.setAttribute('d', paths.rim);
        capGrain.current?.setAttribute('d', paths.grain);
        capIce.current?.setAttribute('d', paths.ice);
      }
      if (capSvg.current.getAttribute('width') !== String(w)) capSvg.current.setAttribute('width', String(w));
    };
    const draw = (now: number, force=false) => {
      if (document.hidden) {
        last = 0;
        return;
      }
      if (!force && now - lastContourDraw < 13) return;
      const profile = owner ? readLiquidContour(owner) : undefined;
      let w = live.current.width;
      let h = live.current.height;
      if (profile) {
        const lateral = profile.direction === 'left' || profile.direction === 'right';
        w = lateral ? profile.height : profile.width;
        h = lateral ? profile.width : profile.height;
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
      const dt = last ? Math.min(.065, Math.max(0, (now - last) / 1000)) : 0;
      last = now;
      rendered = now;
      oldWidth = w;
      oldHeight = h;
      const {
        policy: p,
        musicLevel: storedLevel,
        readMusicLevel: readLevel,
        targetWidth: goalWidth,
        targetHeight: goalHeight,
      } = live.current;
      paintedRadius = profile?.radius;
      paintCap(w, h, profile);
      if (!node || !context) return;
      const level=readLevel?.() ?? storedLevel;
      const scale = Math.min(2, window.devicePixelRatio || 1),
        bottom = selection.fall ? 90 : p.garland !== "off" ? 48 : 8;
      const neededW = Math.max(w, goalWidth) + leftPad + rightPad,
        neededH = Math.max(h, goalHeight) + bottom + 10 + topPad;
      // Reserve room for the spring's destination in one resize. Keep the
      // backing store through the transition and release it after the pill settles.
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
        const pixelsW = Math.ceil(backingCssW * scale);
        const pixelsH = Math.ceil(backingCssH * scale);
        if (node.width !== pixelsW) node.width = pixelsW;
        if (node.height !== pixelsH) node.height = pixelsH;
        node.style.width = `${backingCssW}px`;
        node.style.height = `${backingCssH}px`;
      }
      // The backing store can outlive a resize. Waves and lamp halos painted
      // outside the next frame's contour must be cleared along with the pill.
      context.resetTransform();
      context.clearRect(0, 0, node.width, node.height);
      context.setTransform(scale, 0, 0, scale, leftPad * scale, topPad * scale);
      if (selection.fall) {
        const rect = owner?.getBoundingClientRect();
        const renderScale = rect && rect.width > 0 && w > 0 ? rect.width / w : 1;
        const below = rect ? Math.max(0, Math.min(90, (window.innerHeight - rect.bottom) / renderScale)) : 90;
        const radius = Math.min(w / 2, h / 2, parseFloat(owner?.style.borderBottomLeftRadius ?? '') || 26);
        const bottomAt = (x: number) => profile?.direction === 'down' && x > radius && x < w - radius
          ? contourY(profile, x, w, h)
          : liquidBottomAt(x - w / 2, w, h, radius);
        const flakes = snow.step({
          left: rect?.left ?? 0, top: rect?.top ?? 0, scale: renderScale, width: w, height: h,
          below, density: p.density, emit: p.fall, cap: p.cap, bottomAt,
        }, dt);
        for (const flake of flakes) {
          if (flake.opacity <= 0) continue;
          context.beginPath();
          context.arc(flake.x, flake.y + SNOW_PILL_TOP, flake.radius, 0, Math.PI * 2);
          context.fillStyle = `rgba(239,247,255,${flake.opacity})`;
          context.fill();
        }
      }
      peak = Math.max(0.005, finiteLevel(level), peak * Math.exp(-dt / 0.8));
      music +=
        (Math.min(1, finiteLevel(level) / peak) - music) * Math.min(1, dt * 10);
      if (music < .4) beatArmed = true;
      if (beatArmed && music > .72) { beat++; beatArmed = false; }
      if (p.garland !== "off") {
        const contour = (profile?.direction ?? 'down') === lightDirection ? profile : undefined;
        const rawCorners = [owner?.style.borderTopLeftRadius, owner?.style.borderBottomLeftRadius, owner?.style.borderBottomRightRadius];
        const corner = contour?.radius ?? (Math.max(...rawCorners.map(value => parseFloat(value ?? '') || 0)) || undefined);
        context.save();
        if (lightDirection !== 'down' || flush) context.translate(0, SNOW_PILL_TOP);
        const [a, b, c, d, x, y] = liquidAxis(lightDirection, w, h).matrix;
        context.transform(a, b, c, d, x, y);
        if (lightDirection === 'down' && !flush) {
          paintGarland(context, w, h, capsule, contour, p.garland, now, music, !p.animateGarland, scale, corner, beat, p.cap);
        } else {
          const span = lateral ? h : w, depth = lateral ? w : h;
          // Follow the animated taskbar-facing corners as the notch lifts clear.
          const backCorner = !capsule && lightDirection === 'up'
            ? parseFloat(owner?.style.borderBottomLeftRadius ?? '') || undefined : undefined;
          paintPerimeterGarland(context, span, depth, contour, corner ?? Math.min(depth / 2, 26),
            lightDirection, p.cap, scale, {
              mode: p.garland, time: now, music, still: !p.animateGarland, beat,
            }, { open: !capsule && !backCorner, inset: flush && capsule ? 3 : 0, backCorner });
        }
        context.restore();
      }
    };
    let capBends = false;
    const observeContour = owner && (policy.cap || policy.garland !== 'off') ? observeLiquidContour(owner, () => {
      const profile = readLiquidContour(owner);
      const now = performance.now();
      if (!animateCanvas && policy.garland !== 'off' && profile?.radius !== paintedRadius) {
        draw(now, true);
        return;
      }
      if (!reducedMotion && policy.garland !== 'off' && profile?.direction === lightDirection &&
          lightDirection !== 'down' && now - lastContourDraw >= 13) {
        lastContourDraw = now;
        draw(now, true);
        return;
      }
      if (profile?.direction === 'up') {
        capBends = true;
        paintCap(profile.width, profile.height, profile);
      } else if (capBends) {
        capBends = false;
        paintCap(live.current.width, live.current.height);
      }
    }) : undefined;
    repaint.current=()=>draw(performance.now(),true);
    draw(performance.now(),true);
    if (animateCanvas) {
      const sub = subscribeAnimationFrames(draw, () => {
        const p = live.current.policy;
        const snowfall = p.fall || snow.hasFlakes();
        if (!snowfall && p.garland === 'off') return Infinity;
        if (performance.now() < resizingUntilRef.current) return 0;
        return snowfall || music >= .04 ? 33 : 45;
      });
      stop = sub;
      wakeRef.current = sub.refresh;
    }
    return () => {
      stop();
      observeContour?.();
      wakeRef.current = () => {};
      repaint.current=()=>{};
      if (node && context) context.clearRect(0, 0, node.width, node.height);
    };
  }, [
    policy.active,
    reducedMotion,
    needsCanvas,
    animateCanvas,
    policy.cap,
    selection.fall,
    policy.garland,
    capsule,
    lightDirection,
    flush,
    leftPad,
    rightPad,
    topPad,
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
      {needsCanvas && <canvas
        ref={canvas}
        data-garland={policy.garland !== "off" ? policy.garland : undefined}
        data-top-garland={capsule && lightDirection === 'down' && policy.garland !== "off" ? true : undefined}
        style={{
          left: -leftPad,
          top: -topPad,
        }}
      />}
      {policy.cap && (
        <svg ref={capSvg} height={SNOW_CAP_HEIGHT} className="wi-snow-cap"
          style={flush && lightDirection === 'down' ? { top: SNOW_PILL_TOP } : undefined}>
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
