import React, { useState, useRef } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import './Wheel.css';

const SEGMENTS = [
  { mult: 0,   label: 'LOSE', bg: '#1e293b', text: '#475569' },
  { mult: 1.5, label: '1.5×', bg: '#1d4ed8', text: '#bfdbfe' },
  { mult: 0,   label: 'LOSE', bg: '#0f172a', text: '#334155' },
  { mult: 2,   label: '2×',   bg: '#065f46', text: '#6ee7b7' },
  { mult: 0.5, label: '½×',   bg: '#1e293b', text: '#94a3b8' },
  { mult: 3,   label: '3×',   bg: '#9a3412', text: '#fdba74' },
  { mult: 0,   label: 'LOSE', bg: '#0f172a', text: '#334155' },
  { mult: 5,   label: '5×',   bg: '#78350f', text: '#fbbf24' },
  { mult: 0.5, label: '½×',   bg: '#1e293b', text: '#94a3b8' },
  { mult: 10,  label: '10×',  bg: '#7f1d1d', text: '#fca5a5' },
  { mult: 0,   label: 'LOSE', bg: '#0f172a', text: '#334155' },
  { mult: 20,  label: '20×',  bg: '#4c1d95', text: '#c4b5fd' },
];

const N = SEGMENTS.length;        // 12
const SEG_DEG = 360 / N;          // 30°
const CX = 160, CY = 160, R = 145, R_TEXT = 108;

function polar(angleDeg, r) {
  const rad = (angleDeg - 90) * (Math.PI / 180);
  return [CX + r * Math.cos(rad), CY + r * Math.sin(rad)];
}

function segmentPath(i) {
  const a0 = i * SEG_DEG;
  const a1 = a0 + SEG_DEG;
  const [x0, y0] = polar(a0, R);
  const [x1, y1] = polar(a1, R);
  return `M ${CX} ${CY} L ${x0} ${y0} A ${R} ${R} 0 0 1 ${x1} ${y1} Z`;
}

const multColor = (m) => {
  if (m >= 10) return '#fca5a5';
  if (m >= 5)  return '#fbbf24';
  if (m >= 2)  return '#6ee7b7';
  if (m >= 1)  return '#93c5fd';
  if (m > 0)   return '#94a3b8';
  return '#475569';
};

const Wheel = () => {
  const { user, updateBalance } = useAuth();
  const [bet, setBet] = useState(10);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const wheelGroupRef = useRef(null);
  const currentDegRef = useRef(0);

  const spin = async () => {
    if (spinning) return;
    const wager = Number(bet);
    if (!wager || wager <= 0) { setError('Enter a bet'); return; }
    if ((user?.balance ?? 0) < wager) { setError('Insufficient balance'); return; }
    setError('');
    setResult(null);
    setSpinning(true);

    try {
      const { data } = await api.post('/games/wheel', { betAmount: wager });

      // Calculate the exact rotation needed for the winning segment to face the top pointer
      const segCenterFromTop = data.segmentIndex * SEG_DEG + SEG_DEG / 2;
      const stopAngle = (360 - segCenterFromTop % 360 + 360) % 360;
      const currentMod = currentDegRef.current % 360;
      const delta = ((stopAngle - currentMod) + 360) % 360;
      const newDeg = currentDegRef.current + 5 * 360 + delta;
      currentDegRef.current = newDeg;

      const el = wheelGroupRef.current;
      if (el) {
        el.style.transition = 'transform 4s cubic-bezier(0.17,0.67,0.12,1)';
        el.style.transformOrigin = `${CX}px ${CY}px`;
        el.style.transform = `rotate(${newDeg}deg)`;
      }

      setTimeout(() => {
        setResult(data);
        updateBalance(data.newBalance);
        setHistory(prev => [data, ...prev.slice(0, 9)]);
        setSpinning(false);
      }, 4300);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Spin failed');
      setSpinning(false);
    }
  };

  return (
    <div className="wheel-page">
      <div className="wheel-scanlines" />
      <div className="wheel-layout">

        {/* ── Left panel ── */}
        <aside className="wheel-panel">
          <div className="wheel-panel-title">
            <span>WHEEL</span>
            <small>Fortune Spin</small>
          </div>

          <div className="w-ctrl">
            <label>BET ($)</label>
            <div className="w-num-row">
              <button onClick={() => setBet(b => Math.max(1, b - 1))} disabled={spinning}>−</button>
              <input type="number" min="1" value={bet} onChange={e => setBet(Number(e.target.value))} disabled={spinning} />
              <button onClick={() => setBet(b => b + 1)} disabled={spinning}>+</button>
            </div>
            <div className="w-chips">
              {[1, 5, 10, 25, 50].map(v => (
                <button key={v} className={`wc ${bet === v ? 'on' : ''}`} onClick={() => setBet(v)} disabled={spinning}>${v}</button>
              ))}
            </div>
          </div>

          <button className="w-spin-btn" onClick={spin} disabled={spinning}>
            {spinning ? '…SPINNING' : '▶ SPIN'}
          </button>

          <div className="w-balance">
            <span>Balance</span>
            <strong>${(user?.balance ?? 0).toFixed(2)}</strong>
          </div>

          {error && <div className="w-error">⚠ {error}</div>}

          {result && (
            <div className={`w-result ${result.multiplier > 0 ? 'win' : 'lose'}`}>
              <span className="wr-label">{result.multiplier > 0 ? 'WIN!' : 'NO LUCK'}</span>
              <span className="wr-mult" style={{ color: multColor(result.multiplier) }}>
                {result.multiplier > 0 ? `${result.multiplier}×` : '—'}
              </span>
              {result.win > 0 && <span className="wr-win">+${Number(result.win).toFixed(2)}</span>}
            </div>
          )}

          {history.length > 0 && (
            <div className="w-history">
              <span className="wh-label">HISTORY</span>
              <div className="wh-list">
                {history.map((h, i) => (
                  <span key={i} className="wh-item" style={{ color: multColor(h.multiplier) }}>
                    {h.multiplier > 0 ? `${h.multiplier}×` : 'L'}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="w-paytable">
            <span className="wp-label">PAY TABLE</span>
            {[20, 10, 5, 3, 2, 1.5, 0.5].map(m => {
              const count = SEGMENTS.filter(s => s.mult === m).length;
              return (
                <div key={m} className="wp-row">
                  <span style={{ color: multColor(m) }}>{m}×</span>
                  <span className="wp-count">{count} {count === 1 ? 'slot' : 'slots'}</span>
                </div>
              );
            })}
            <div className="wp-row">
              <span style={{ color: '#475569' }}>LOSE</span>
              <span className="wp-count">{SEGMENTS.filter(s => s.mult === 0).length} slots</span>
            </div>
          </div>
        </aside>

        {/* ── Wheel ── */}
        <div className="wheel-area">
          <div className="wheel-pointer" />
          <svg width="320" height="320" viewBox="0 0 320 320" className="wheel-svg">
            {/* Outer decorative ring */}
            <circle cx={CX} cy={CY} r={R + 10} fill="none" stroke="#0f172a" strokeWidth="14" />
            <circle cx={CX} cy={CY} r={R + 10} fill="none" stroke="#1e3a5f" strokeWidth="2" />

            {/* Spinning group */}
            <g ref={wheelGroupRef}>
              {SEGMENTS.map((seg, i) => {
                const midAngle = i * SEG_DEG + SEG_DEG / 2;
                const [tx, ty] = polar(midAngle, R_TEXT);
                return (
                  <g key={i}>
                    <path d={segmentPath(i)} fill={seg.bg} stroke="#0a0f1e" strokeWidth="1.2" />
                    <text
                      x={tx} y={ty}
                      fill={seg.text}
                      fontSize="11"
                      fontWeight="900"
                      fontFamily="VT323, monospace"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midAngle}, ${tx}, ${ty})`}
                    >
                      {seg.label}
                    </text>
                  </g>
                );
              })}
            </g>

            {/* Center hub */}
            <circle cx={CX} cy={CY} r="24" fill="#0a0f1e" stroke="#fbbf24" strokeWidth="2.5" />
            <circle cx={CX} cy={CY} r="9"  fill="#fbbf24" />

            {/* Tick marks */}
            {SEGMENTS.map((_, i) => {
              const a = i * SEG_DEG;
              const [ix, iy] = polar(a, R + 3);
              const [ox, oy] = polar(a, R + 10);
              return <line key={i} x1={ix} y1={iy} x2={ox} y2={oy} stroke="#fbbf24" strokeWidth="2" />;
            })}
          </svg>
        </div>
      </div>
    </div>
  );
};

export default Wheel;
