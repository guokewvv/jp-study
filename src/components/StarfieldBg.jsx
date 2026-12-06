import React, { useEffect, useRef } from 'react';

export default function StarfieldBg() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const palette = ['#ffffff', '#c7e9ff', '#7ce8ff', '#d8b4fe', '#ffd66b', '#ffb8dc'];

    const createStars = () => {
      const count = Math.min(85, Math.max(45, Math.floor((width * height) / 9500)));
      return Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.65 + 0.4,
        alpha: Math.random() * 0.7 + 0.2,
        speed: Math.random() * 0.018 + 0.006,
        phase: Math.random() * Math.PI * 2,
        driftY: -(Math.random() * 0.12 + 0.03),
        color: palette[Math.floor(Math.random() * palette.length)],
        isCross: Math.random() < 0.16,
      }));
    };

    let stars = [];
    let shootingStar = null;
    let nextShootTime = performance.now() + 2600;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = createStars();
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (now) => {
      ctx.clearRect(0, 0, width, height);

      for (const s of stars) {
        if (!reducedMotion) {
          s.phase += s.speed;
          s.y += s.driftY;
          if (s.y < -4) {
            s.y = height + 4;
            s.x = Math.random() * width;
          }
        }
        const twinkle = 0.45 + 0.55 * Math.sin(s.phase);
        const a = Math.min(1, s.alpha * twinkle);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;

        if (s.isCross) {
          // 细腻四角星芒
          const arm = s.r * 3.1;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y - arm);
          ctx.quadraticCurveTo(s.x, s.y, s.x + arm, s.y);
          ctx.quadraticCurveTo(s.x, s.y, s.x, s.y + arm);
          ctx.quadraticCurveTo(s.x, s.y, s.x - arm, s.y);
          ctx.quadraticCurveTo(s.x, s.y, s.x, s.y - arm);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 偶尔划过的轻盈流星
      if (!reducedMotion) {
        if (!shootingStar && now > nextShootTime) {
          shootingStar = {
            x: width * (0.25 + Math.random() * 0.7),
            y: height * (0.05 + Math.random() * 0.25),
            vx: -(6.5 + Math.random() * 3.5),
            vy: 3.2 + Math.random() * 2,
            life: 0,
            maxLife: 34,
          };
        }
        if (shootingStar) {
          shootingStar.x += shootingStar.vx;
          shootingStar.y += shootingStar.vy;
          shootingStar.life += 1;
          const t = 1 - shootingStar.life / shootingStar.maxLife;
          const tailX = shootingStar.x - shootingStar.vx * 8;
          const tailY = shootingStar.y - shootingStar.vy * 8;

          const grad = ctx.createLinearGradient(
            shootingStar.x,
            shootingStar.y,
            tailX,
            tailY
          );
          grad.addColorStop(0, `rgba(180, 240, 255, ${0.85 * t})`);
          grad.addColorStop(1, 'rgba(124, 232, 255, 0)');

          ctx.save();
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(shootingStar.x, shootingStar.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();
          ctx.restore();

          if (shootingStar.life >= shootingStar.maxLife) {
            shootingStar = null;
            nextShootTime = now + 4500 + Math.random() * 5500;
          }
        }
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="starfield-canvas" aria-hidden="true" />;
}
