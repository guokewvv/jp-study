import React, { useMemo } from 'react';

const COLORS = ['#7ce8ff', '#ffd66b', '#ff8ec7', '#c4b5fd', '#ffffff', '#4ade80'];

export default function StarBurst({ burst }) {
  const particles = useMemo(() => {
    if (!burst) return [];
    return Array.from({ length: 22 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 22 + (Math.random() - 0.5) * 0.25;
      const distance = 68 + Math.random() * 96;
      return {
        id: `${burst.id}-${i}`,
        dx: `${Math.round(Math.cos(angle) * distance)}px`,
        dy: `${Math.round(Math.sin(angle) * distance - 18)}px`,
        size: `${Math.round(5 + Math.random() * 6)}px`,
        color: COLORS[i % COLORS.length],
      };
    });
  }, [burst]);

  if (!burst) return null;

  return (
    <div className="starburst-overlay" key={burst.id} aria-hidden="true">
      {particles.map((p) => (
        <span
          key={p.id}
          className="star-particle"
          style={{
            '--dx': p.dx,
            '--dy': p.dy,
            '--size': p.size,
            '--color': p.color,
          }}
        />
      ))}
      {burst.label && <div className="starburst-toast">{burst.label}</div>}
    </div>
  );
}
