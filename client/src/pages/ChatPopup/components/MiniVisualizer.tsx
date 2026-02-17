import { FC, useCallback, useEffect, useRef } from "react";

type MiniVisualizerProps = {
  analyser: AnalyserNode | null;
  size?: number;
  color?: string;
  isConnected?: boolean;
};

const MAX_INTENSITY = 255;

export const MiniVisualizer: FC<MiniVisualizerProps> = ({
  analyser,
  size = 48,
  color = "#76B900",
  isConnected = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number | null>(null);

  const draw = useCallback(() => {
    requestRef.current = window.requestAnimationFrame(draw);
    if (!canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;

    const audioData = new Uint8Array(140);
    analyser?.getByteFrequencyData(audioData);

    const averageIntensity = Math.sqrt(
      audioData.reduce((acc, curr) => acc + curr * curr, 0) / audioData.length,
    );
    const intensity = Math.min(averageIntensity * 1.4, MAX_INTENSITY);
    const relIntensity = intensity / MAX_INTENSITY;

    const centerX = size / 2;
    const centerY = size / 2;
    const maxRadius = size * 0.45;
    const radius = isConnected
      ? (0.3 + 0.7 * relIntensity) * maxRadius
      : relIntensity * maxRadius;

    ctx.clearRect(0, 0, size, size);

    // Outer glow
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color + "40";
    ctx.fill();

    // Inner circle
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 0.7, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();

    // Core dot
    if (isConnected) {
      ctx.beginPath();
      ctx.arc(centerX, centerY, maxRadius * 0.2, 0, 2 * Math.PI);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }
  }, [analyser, size, color, isConnected]);

  useEffect(() => {
    draw();
    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className="flex-shrink-0"
    />
  );
};
