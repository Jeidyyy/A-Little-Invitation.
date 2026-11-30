import React, { useEffect, useRef } from 'react';

interface ConfettiBurstProps {
  triggerKey: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  opacity: number;
  shape: 'heart' | 'petal' | 'ribbon';
  wobble: number;
  wobbleSpeed: number;
}

const PALETTE = [
  '#E11D48', // strawberry rose
  '#F43F5E', // warm rose
  '#F472B6', // pastel pink
  '#FBCFE8', // soft blush
  '#FDA4AF', // peach rose
  '#FBBF24', // warm champagne gold
  '#FFF1F2', // petal white
];

function drawHeart(ctx: CanvasRenderingContext2D, size: number) {
  const s = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s, -s * 0.4, -s * 1.15, s * 0.65, 0, s * 1.25);
  ctx.bezierCurveTo(s * 1.15, s * 0.65, s, -s * 0.4, 0, s * 0.35);
  ctx.closePath();
  ctx.fill();
}

export const ConfettiBurst: React.FC<ConfettiBurstProps> = ({ triggerKey }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (triggerKey <= 0) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updateSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    updateSize();

    const width = window.innerWidth;
    const height = window.innerHeight;
    const originX = width / 2;
    const originY = Math.min(height * 0.42, 340);

    const shapes: Particle['shape'][] = ['heart', 'petal', 'ribbon'];
    const particles: Particle[] = Array.from({ length: 110 }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.35;
      const speed = 5 + Math.random() * 11;
      const sideOffset = i % 3 === 0 ? -width * 0.14 : i % 3 === 1 ? width * 0.14 : 0;
      return {
        x: originX + sideOffset + (Math.random() - 0.5) * 40,
        y: originY + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5,
        size: 7 + Math.random() * 7,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.14,
        opacity: 1,
        shape: shapes[Math.floor(Math.random() * shapes.length)],
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.06 + Math.random() * 0.08,
      };
    });

    let animationFrameId = 0;
    let frame = 0;

    const render = () => {
      frame++;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      let aliveCount = 0;
      for (const p of particles) {
        p.wobble += p.wobbleSpeed;
        p.vx *= 0.985;
        p.vy += 0.24; // gentle gravity
        p.x += p.vx + Math.sin(p.wobble) * 0.8;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;

        if (frame > 85) {
          p.opacity -= 0.015;
        }

        if (p.opacity > 0.02 && p.y < window.innerHeight + 60) {
          aliveCount++;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.opacity);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;

          if (p.shape === 'heart') {
            drawHeart(ctx, p.size);
          } else if (p.shape === 'petal') {
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * 0.6, p.size * 0.36, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-p.size * 0.55, -p.size * 0.22, p.size * 1.1, p.size * 0.44);
          }
          ctx.restore();
        }
      }

      if (aliveCount > 0) {
        animationFrameId = window.requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };

    animationFrameId = window.requestAnimationFrame(render);
    window.addEventListener('resize', updateSize);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', updateSize);
    };
  }, [triggerKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
};
