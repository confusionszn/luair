import { useEffect, useRef } from "react";
import {
  CrosshairRenderer,
  type SpreadSimMode,
} from "../engine/crosshairRenderer";
import type { CrosshairConfig } from "../types/crosshair";

interface CrosshairCanvasProps {
  config: CrosshairConfig;
  firing?: boolean;
  spreadSimulation?: SpreadSimMode;
  className?: string;
}

export function CrosshairCanvas({
  config,
  firing = false,
  spreadSimulation = "off",
  className = "pointer-events-none fixed inset-0 z-10 block h-screen w-screen",
}: CrosshairCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<CrosshairRenderer | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new CrosshairRenderer(canvas, config);
    renderer.setFiring(firing);
    renderer.setSpreadSimulation(spreadSimulation);
    rendererRef.current = renderer;

    return () => {
      renderer.destroy();
      rendererRef.current = null;
    };
    // Mount once; updates flow through the dedicated effect hooks below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    rendererRef.current?.updateConfig(config);
  }, [config]);

  useEffect(() => {
    rendererRef.current?.setFiring(firing);
  }, [firing]);

  useEffect(() => {
    rendererRef.current?.setSpreadSimulation(spreadSimulation);
  }, [spreadSimulation]);

  const isOverlayFullScreen = className.includes("fixed");
  const wrapperClass =
    isOverlayFullScreen || className.includes("absolute")
      ? `pointer-events-none select-none overflow-hidden ${className}`
      : `pointer-events-none relative select-none overflow-hidden ${className}`;

  const showImgLayer = !config.hideCrosshair && Boolean(config.imgSrc);
  const baseSize = Math.max(12, (config.length || 16) * 2);
  const globalScale = Math.min(3, Math.max(0.25, config.scale ?? 1));
  const spinDurationSec = Math.max(0.35, 6 / Math.max(1, config.spinSpeed || 4));

  return (
    <div className={wrapperClass}>
      <canvas ref={canvasRef} className="block h-full w-full" />
      {showImgLayer && config.imgSrc && (
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 flex items-center justify-center"
          style={{
            width: `${baseSize}px`,
            height: `${baseSize}px`,
            maxWidth: isOverlayFullScreen ? undefined : "85%",
            maxHeight: isOverlayFullScreen ? undefined : "85%",
            transform: `translate(calc(-50% + ${config.offsetX}px), calc(-50% + ${config.offsetY}px)) scale(${globalScale}) rotate(${config.rotation}deg)`,
            opacity: Math.min(1, Math.max(0.05, config.opacity)),
            filter: config.blur > 0 ? `blur(${config.blur}px)` : undefined,
          }}
        >
          <img
            src={config.imgSrc}
            alt=""
            draggable={false}
            className="h-full w-full object-contain"
            style={
              config.animate
                ? { animation: `luair-spin ${spinDurationSec}s linear infinite` }
                : undefined
            }
          />
        </div>
      )}
    </div>
  );
}
