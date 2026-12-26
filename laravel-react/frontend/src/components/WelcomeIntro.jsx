import { useEffect, useState } from 'react';
import logoParamadina from '../assets/logo-paramadina.png';

/**
 * Welcome intro animation:
 * 1. Enter (0 - 1.1s): Background blurs while Paramadina logo enlarges at the center.
 * 2. Glow (1.1s - 2.7s): Logo radiates bright light rays & shimmer sweep while blurred.
 * 3. Dock (2.7s - 4.1s): Background returns sharp (HD) as logo glides smoothly to top-left.
 */
export default function WelcomeIntro() {
  const [phase, setPhase] = useState('enter'); // enter | glow | dock | done
  const [target, setTarget] = useState(null);

  useEffect(() => {
    const tGlow = setTimeout(() => setPhase('glow'), 1100);

    const tDock = setTimeout(() => {
      const el = document.querySelector('.sidebar-logo');
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          setTarget({
            left: r.left,
            top: r.top,
            width: r.width,
            height: r.height,
          });
        }
      }
      setPhase('dock');
    }, 2700);

    const tDone = setTimeout(() => setPhase('done'), 4250);

    return () => {
      clearTimeout(tGlow);
      clearTimeout(tDock);
      clearTimeout(tDone);
    };
  }, []);

  if (phase === 'done') return null;

  const isDock = phase === 'dock';
  const logoStyle = isDock && target
    ? {
        left: `${target.left}px`,
        top: `${target.top}px`,
        width: `${target.width}px`,
        height: `${target.height}px`,
        transform: 'translate(0, 0) scale(1)',
      }
    : isDock
      ? {
          left: '16px',
          top: '14px',
          width: '70px',
          height: '36px',
          transform: 'translate(0, 0) scale(1)',
        }
      : undefined;

  return (
    <div
      className={`welcome-intro welcome-${phase}`}
      aria-hidden="true"
      data-testid="welcome-intro"
    >
      <div className="welcome-backdrop" />
      <div className="welcome-logo-stage" style={logoStyle}>
        <div className="welcome-rays" />
        <img
          src={logoParamadina}
          alt=""
          className="welcome-logo-img"
        />
        <span className="welcome-shine" />
      </div>
    </div>
  );
}
