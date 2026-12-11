import { useCallback, useEffect, useRef, useState } from "react";
import type { ThemeConfig } from "../types/themes";

interface ThemeBackgroundLayerProps {
  theme: ThemeConfig;
}

interface DecodedGifFrame {
  bitmap: ImageBitmap;
  durationMs: number;
}

function FallingSnowCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;

    interface Flake {
      x: number;
      y: number;
      r: number;
      vy: number;
      vx: number;
      phase: number;
      alpha: number;
    }

    const flakes: Flake[] = Array.from({ length: 64 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.1 + Math.random() * 2.5,
      vy: 22 + Math.random() * 38,
      vx: (Math.random() - 0.5) * 14,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.55,
    }));

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.phase += dt * 1.4;
        const px = f.x * width + Math.sin(f.phase) * 10;
        let py = f.y * height + f.vy * dt;
        let nextX = (f.x * width + f.vx * dt) / Math.max(1, width);
        if (py > height + 8) {
          py = -8;
          nextX = Math.random();
        }
        if (nextX < -0.05) nextX = 1.04;
        if (nextX > 1.05) nextX = -0.04;
        f.x = nextX;
        f.y = py / Math.max(1, height);

        ctx.beginPath();
        ctx.arc(px, py, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 250, 245, ${f.alpha})`;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}

function JollyChristmasTreesBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 h-56 overflow-hidden opacity-[0.18]"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1200 260"
        preserveAspectRatio="xMidYMax slice"
        className="h-full w-full"
      >
        {/* Soft snowdrifts */}
        <path
          d="M0 245 Q220 205 480 232 T960 225 T1200 242 L1200 260 L0 260 Z"
          fill="#bbf7d0"
          opacity="0.22"
        />
        {[
          { x: 95, scale: 1.05 },
          { x: 235, scale: 0.78 },
          { x: 405, scale: 0.92 },
          { x: 645, scale: 0.74 },
          { x: 830, scale: 1.08 },
          { x: 1020, scale: 0.86 },
          { x: 1135, scale: 0.68 },
        ].map((tree, idx) => (
          <g
            key={idx}
            transform={`translate(${tree.x}, 248) scale(${tree.scale})`}
          >
            <rect x="-8" y="-26" width="16" height="26" rx="3" fill="#7c2d12" />
            <polygon points="0,-168 -48,-96 48,-96" fill="#166534" />
            <polygon points="0,-132 -58,-54 58,-54" fill="#15803d" />
            <polygon points="0,-90 -68,-22 68,-22" fill="#22c55e" />
            <circle cx="0" cy="-174" r="5" fill="#fde047" />
            <circle cx="-18" cy="-104" r="3.5" fill="#ef4444" />
            <circle cx="22" cy="-66" r="3.5" fill="#fde047" />
            <circle cx="-26" cy="-38" r="3.5" fill="#ef4444" />
            <circle cx="16" cy="-118" r="3" fill="#f8fafc" />
          </g>
        ))}
      </svg>
    </div>
  );
}

function GifMediaCanvas({
  src,
  speed,
  mode,
  columns,
  gap,
  scale,
  rotation,
  onFallbackNeeded,
}: {
  src: string;
  speed: number;
  mode: ThemeConfig["bgImageMode"];
  columns: number;
  gap: number;
  scale: number;
  rotation: number;
  onFallbackNeeded: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveOptsRef = useRef({
    speed,
    mode,
    columns,
    gap,
    scale,
    rotation,
    onFallbackNeeded,
  });
  liveOptsRef.current = { speed, mode, columns, gap, scale, rotation, onFallbackNeeded };

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    const frames: DecodedGifFrame[] = [];

    const run = async () => {
      const AnyImageDecoder = (
        globalThis as unknown as {
          ImageDecoder?: new (init: {
            data: BufferSource;
            type: string;
          }) => {
            tracks: { ready: Promise<void>; selectedTrack?: { frameCount: number } };
            decode: (opts: { frameIndex: number }) => Promise<{
              image: VideoFrame;
            }>;
            close: () => void;
          };
        }
      ).ImageDecoder;

      if (!AnyImageDecoder) {
        liveOptsRef.current.onFallbackNeeded();
        return;
      }

      try {
        const res = await fetch(src);
        const buf = await res.arrayBuffer();
        if (cancelled) return;

        const decoder = new AnyImageDecoder({ data: buf, type: "image/gif" });
        await decoder.tracks.ready;
        const count = Math.min(180, decoder.tracks.selectedTrack?.frameCount || 1);
        for (let i = 0; i < count; i += 1) {
          if (cancelled) {
            decoder.close();
            return;
          }
          const decoded = await decoder.decode({ frameIndex: i });
          const bitmap = await createImageBitmap(decoded.image);
          const durationUs = decoded.image.duration ?? 60_000;
          decoded.image.close();
          frames.push({
            bitmap,
            durationMs: Math.max(20, durationUs / 1000),
          });
        }
        decoder.close();
      } catch {
        if (!cancelled) liveOptsRef.current.onFallbackNeeded();
        return;
      }

      if (cancelled || frames.length === 0) return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const resize = () => {
        const parent = canvas.parentElement;
        if (!parent) return;
        canvas.width = Math.max(1, parent.clientWidth);
        canvas.height = Math.max(1, parent.clientHeight);
      };
      resize();
      const ro = new ResizeObserver(resize);
      if (canvas.parentElement) ro.observe(canvas.parentElement);

      let frameIdx = 0;
      let elapsedMs = 0;
      let lastTime = performance.now();

      const draw = (now: number) => {
        if (cancelled) {
          ro.disconnect();
          return;
        }
        const opts = liveOptsRef.current;
        const dt = Math.min(100, now - lastTime) * Math.min(3, Math.max(0.25, opts.speed));
        lastTime = now;
        elapsedMs += dt;

        while (elapsedMs >= frames[frameIdx].durationMs && frames.length > 1) {
          elapsedMs -= frames[frameIdx].durationMs;
          frameIdx = (frameIdx + 1) % frames.length;
        }

        const bmp = frames[frameIdx].bitmap;
        const cw = canvas.width;
        const ch = canvas.height;
        ctx.clearRect(0, 0, cw, ch);

        if (opts.mode === "grid") {
          ctx.save();
          ctx.translate(cw / 2, ch / 2);
          ctx.rotate((opts.rotation * Math.PI) / 180);
          ctx.scale(opts.scale, opts.scale);
          const cols = Math.max(2, Math.min(8, opts.columns));
          const cellW = Math.max(48, (cw * 1.4 - opts.gap * (cols - 1)) / cols);
          const cellH = cellW * (bmp.height / Math.max(1, bmp.width));
          const rows = Math.ceil((ch * 1.6) / (cellH + opts.gap)) + 2;
          const startX = -((cols * (cellW + opts.gap)) / 2);
          const startY = -((rows * (cellH + opts.gap)) / 2);
          for (let r = 0; r < rows; r += 1) {
            for (let c = 0; c < cols + 2; c += 1) {
              ctx.drawImage(
                bmp,
                startX + c * (cellW + opts.gap),
                startY + r * (cellH + opts.gap),
                cellW,
                cellH,
              );
            }
          }
          ctx.restore();
        } else {
          const imgRatio = bmp.width / Math.max(1, bmp.height);
          const canvasRatio = cw / Math.max(1, ch);
          let dw = cw;
          let dh = ch;
          if (opts.mode === "cover") {
            if (imgRatio > canvasRatio) {
              dh = ch;
              dw = ch * imgRatio;
            } else {
              dw = cw;
              dh = cw / imgRatio;
            }
          } else {
            if (imgRatio > canvasRatio) {
              dw = cw;
              dh = cw / imgRatio;
            } else {
              dh = ch;
              dw = ch * imgRatio;
            }
          }
          ctx.drawImage(bmp, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
        }

        rafId = window.requestAnimationFrame(draw);
      };

      rafId = window.requestAnimationFrame(draw);
    };

    void run();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      for (const f of frames) {
        f.bitmap.close();
      }
    };
  }, [src]);

  return <canvas ref={canvasRef} className="h-full w-full" />;
}

export function ThemeBackgroundLayer({ theme }: ThemeBackgroundLayerProps) {
  const [gifDecoderFailed, setGifDecoderFailed] = useState(false);
  const handleFallbackNeeded = useCallback(() => setGifDecoderFailed(true), []);

  useEffect(() => {
    setGifDecoderFailed(false);
  }, [theme.bgMediaSrc, theme.bgMediaType]);

  const hasMedia = theme.bgMediaType !== "none" && Boolean(theme.bgMediaSrc);
  const mediaFilter = `blur(${theme.bgBlurPx ?? 0}px) saturate(${theme.bgSaturation ?? 100}%)`;
  const cols = Math.min(8, Math.max(2, theme.bgGridColumns ?? 4));
  const tileCount = cols * 5;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" aria-hidden="true">
      {hasMedia && theme.bgMediaSrc && (
        <div
          className="absolute inset-0 overflow-hidden"
          style={{
            opacity: Math.min(1, Math.max(0, theme.bgMediaOpacity ?? 0.35)),
            filter: mediaFilter,
          }}
        >
          {theme.bgMediaType === "gif" && !gifDecoderFailed ? (
            <GifMediaCanvas
              src={theme.bgMediaSrc}
              speed={theme.bgGifSpeed ?? 1}
              mode={theme.bgImageMode ?? "cover"}
              columns={cols}
              gap={theme.bgGridGap ?? 16}
              scale={theme.bgGridScale ?? 1}
              rotation={theme.bgGridRotation ?? 0}
              onFallbackNeeded={handleFallbackNeeded}
            />
          ) : theme.bgImageMode === "grid" ? (
            <div
              className="absolute inset-[-35%] grid items-center justify-items-center"
              style={{
                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                gap: `${theme.bgGridGap ?? 16}px`,
                transform: `scale(${theme.bgGridScale ?? 1}) rotate(${theme.bgGridRotation ?? 0}deg)`,
              }}
            >
              {Array.from({ length: tileCount }, (_, i) => (
                <img
                  key={i}
                  src={theme.bgMediaSrc ?? undefined}
                  alt=""
                  draggable={false}
                  className="h-full w-full rounded-lg object-cover"
                />
              ))}
            </div>
          ) : (
            <img
              src={theme.bgMediaSrc}
              alt=""
              draggable={false}
              className={`h-full w-full ${
                theme.bgImageMode === "contain" ? "object-contain" : "object-cover"
              }`}
            />
          )}
        </div>
      )}

      {theme.seasonalEffect === "jolly-christmas" && (
        <>
          <JollyChristmasTreesBackdrop />
          <FallingSnowCanvas />
        </>
      )}
    </div>
  );
}
