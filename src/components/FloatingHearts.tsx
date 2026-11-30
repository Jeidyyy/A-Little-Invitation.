import React from 'react';

interface HeartSpec {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  swayX: string;
  rotMid: string;
  rotEnd: string;
  color: string;
  filled: boolean;
}

const AMBIENT_HEARTS: HeartSpec[] = [
  { id: 1, left: '6%', size: 18, duration: '15s', delay: '0s', opacity: 0.34, swayX: '22px', rotMid: '10deg', rotEnd: '-12deg', color: '#F472B6', filled: true },
  { id: 2, left: '14%', size: 13, duration: '18s', delay: '-4s', opacity: 0.28, swayX: '-16px', rotMid: '-8deg', rotEnd: '14deg', color: '#FB7185', filled: false },
  { id: 3, left: '23%', size: 22, duration: '16s', delay: '-9s', opacity: 0.26, swayX: '18px', rotMid: '12deg', rotEnd: '-8deg', color: '#F9A8D4', filled: true },
  { id: 4, left: '34%', size: 15, duration: '20s', delay: '-2s', opacity: 0.3, swayX: '-20px', rotMid: '-12deg', rotEnd: '10deg', color: '#F43F5E', filled: false },
  { id: 5, left: '47%', size: 16, duration: '17s', delay: '-11s', opacity: 0.24, swayX: '14px', rotMid: '8deg', rotEnd: '-10deg', color: '#EC4899', filled: true },
  { id: 6, left: '58%', size: 20, duration: '14s', delay: '-6s', opacity: 0.3, swayX: '-22px', rotMid: '-10deg', rotEnd: '12deg', color: '#FDA4AF', filled: true },
  { id: 7, left: '69%', size: 14, duration: '19s', delay: '-13s', opacity: 0.28, swayX: '24px', rotMid: '14deg', rotEnd: '-10deg', color: '#FB7185', filled: false },
  { id: 8, left: '79%', size: 24, duration: '16s', delay: '-3s', opacity: 0.26, swayX: '-18px', rotMid: '-8deg', rotEnd: '15deg', color: '#F472B6', filled: true },
  { id: 9, left: '89%', size: 16, duration: '15s', delay: '-8s', opacity: 0.34, swayX: '15px', rotMid: '9deg', rotEnd: '-14deg', color: '#F43F5E', filled: true },
  { id: 10, left: '94%', size: 13, duration: '21s', delay: '-15s', opacity: 0.24, swayX: '-14px', rotMid: '-11deg', rotEnd: '8deg', color: '#EC4899', filled: false },
];

const CELEBRATION_EXTRA: HeartSpec[] = [
  { id: 11, left: '10%', size: 22, duration: '10s', delay: '0s', opacity: 0.45, swayX: '26px', rotMid: '16deg', rotEnd: '-12deg', color: '#E11D48', filled: true },
  { id: 12, left: '29%', size: 18, duration: '11s', delay: '-2.5s', opacity: 0.4, swayX: '-24px', rotMid: '-14deg', rotEnd: '12deg', color: '#F43F5E', filled: true },
  { id: 13, left: '52%', size: 26, duration: '9.5s', delay: '-4s', opacity: 0.38, swayX: '20px', rotMid: '10deg', rotEnd: '-16deg', color: '#EC4899', filled: true },
  { id: 14, left: '74%', size: 20, duration: '12s', delay: '-1.5s', opacity: 0.42, swayX: '-22px', rotMid: '-12deg', rotEnd: '14deg', color: '#FB7185', filled: true },
  { id: 15, left: '86%', size: 22, duration: '10.5s', delay: '-6s', opacity: 0.38, swayX: '18px', rotMid: '12deg', rotEnd: '-10deg', color: '#F472B6', filled: true },
];

interface FloatingHeartsProps {
  celebrating?: boolean;
}

export const FloatingHearts: React.FC<FloatingHeartsProps> = ({ celebrating = false }) => {
  const hearts = celebrating ? [...AMBIENT_HEARTS, ...CELEBRATION_EXTRA] : AMBIENT_HEARTS;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      {hearts.map((heart) => (
        <div
          key={heart.id}
          className="floating-heart absolute -bottom-10"
          style={
            {
              left: heart.left,
              '--float-duration': heart.duration,
              '--float-delay': heart.delay,
              '--heart-opacity': heart.opacity,
              '--sway-x': heart.swayX,
              '--rot-mid': heart.rotMid,
              '--rot-end': heart.rotEnd,
            } as React.CSSProperties
          }
        >
          <svg
            width={heart.size}
            height={heart.size}
            viewBox="0 0 24 24"
            fill={heart.filled ? heart.color : 'none'}
            stroke={heart.color}
            strokeWidth={heart.filled ? 0 : 1.75}
          >
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </div>
      ))}
    </div>
  );
};
