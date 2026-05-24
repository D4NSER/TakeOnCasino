import React, { useEffect, useMemo, useRef, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import './Plinko.css';

const MULTS = {
  8:  { low:[5.6,2.1,1.1,1.0,0.5,1.0,1.1,2.1,5.6], medium:[13,3,1.3,0.7,0.4,0.7,1.3,3,13], high:[29,4,1.5,0.3,0.2,0.3,1.5,4,29] },
  12: { low:[10,3,1.6,1.4,1.1,1,0.5,1,1.1,1.4,1.6,3,10], medium:[33,11,4,2,1.1,0.6,0.3,0.6,1.1,2,4,11,33], high:[170,24,8.1,2,0.7,0.2,0.2,0.2,0.7,2,8.1,24,170] },
  16: { low:[16,9,2,1.4,1.4,1.2,1.1,1,0.5,1,1.1,1.2,1.4,1.4,2,9,16], medium:[110,41,10,5,3,1.5,1,0.5,0.3,0.5,1,1.5,3,5,10,41,110], high:[1000,130,26,9,4,2,0.2,0.2,0.2,0.2,0.2,2,4,9,26,130,1000] }
};

// SVG board constants
const BW = 520;
const BH = 460;
const SIDE = 42;
const TOP = 52;
const BOT = 78;

const lerp = (a, b, t) => a + (b - a) * t;
// smoothstep: natural ease in/out per segment
const smooth = (t) => t * t * (3 - 2 * t);

const multColor = (m) => {
  if (m >= 50)  return '#f59e0b';
  if (m >= 10)  return '#fbbf24';
  if (m >= 3)   return '#fb923c';
  if (m >= 1)   return '#4ade80';
  return '#60a5fa';
};

const Plinko = () => {
  const { user, updateBalance } = useAuth();
  const [bet, setBet] = useState(10);
  const [rows, setRows] = useState(12);
  const [risk, setRisk] = useState('medium');
  const [ballCount, setBallCount] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState([]);
  const [totalWin, setTotalWin] = useState(null);
  const [animatedBalls, setAnimatedBalls] = useState([]);
  const rafRef = useRef(null);

  const board = useMemo(() => {
    const playWidth = BW - SIDE * 2;
    const pinStepX = playWidth / rows;
    const pinStepY = (BH - TOP - BOT) / Math.max(rows - 1, 1);
    const pins = [];
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i <= r; i++) {
        pins.push({
          x: BW / 2 - r * pinStepX / 2 + i * pinStepX,
          y: TOP + r * pinStepY,
        });
      }
    }
    return { playWidth, pinStepX, pinStepY, pins };
  }, [rows]);

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);

  const getPinX = (r, c) => BW / 2 - r * board.pinStepX / 2 + c * board.pinStepX;
  const getPinY = (r) => TOP + r * board.pinStepY;
  const slotCenterX = (pocket, count) => SIDE + (pocket + 0.5) / count * board.playWidth;

  // Build a physically accurate route.
  // Each pin produces THREE waypoints: approach, contact, lateral deflect.
  // This makes every bounce clearly visible as the ball snaps left or right.
  const buildRoute = (pathSteps, pocket, pocketCount) => {
    const { pinStepX, pinStepY } = board;
    const pts = [{ x: BW / 2, y: 4 }]; // drop chute
    let col = 0;

    for (let r = 0; r < rows; r++) {
      const px = getPinX(r, col);
      const py = getPinY(r);
      const dir = pathSteps[r] ?? (Math.random() < 0.5 ? 0 : 1);

      // 1. Arrive just above this pin (from the slot overhead)
      pts.push({ x: px, y: py });

      // 2. Deflect sideways — the key point that shows the bounce
      //    Ball moves 50% of pin spacing left or right, 30% down to next row
      const deflectX = px + (dir === 0 ? -1 : 1) * pinStepX * 0.50;
      const deflectY = py + pinStepY * 0.30;
      pts.push({ x: deflectX, y: deflectY });

      col += dir;
    }

    const tx = slotCenterX(pocket, pocketCount);
    pts.push({ x: tx, y: BH - BOT + 4 });
    pts.push({ x: tx, y: BH - 50 });
    return pts;
  };

  // Sample the route at normalized time t ∈ [0,1].
  // t^1.5 gives genuine gravity acceleration: slow at top, fast at bottom.
  // No per-segment smoothing — linear interpolation keeps bounces crisp.
  const sampleRoute = (pts, t) => {
    if (t >= 1) return pts[pts.length - 1];
    const tG = Math.min(Math.pow(t, 1.5), 1); // gravity
    const scaled = tG * (pts.length - 1);
    const idx = Math.floor(scaled);
    const local = scaled - idx;             // linear within segment = crisp bounces
    const from = pts[idx];
    const to = pts[Math.min(idx + 1, pts.length - 1)];
    return { x: lerp(from.x, to.x, local), y: lerp(from.y, to.y, local) };
  };

  const animateResults = (spinResults, pocketCount, onComplete) => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    if (!spinResults.length) { setAnimatedBalls([]); if (onComplete) onComplete(); return; }

    const start = performance.now();
    const baseDur = 2600 + rows * 100;

    const animated = spinResults.map((result, idx) => ({
      id: `${Date.now()}-${idx}`,
      pocket: result.pocket,
      multiplier: result.multiplier,
      win: result.win,
      delay: idx * 260,
      duration: baseDur + (idx % 3) * 120,
      pts: buildRoute(result.path, result.pocket, pocketCount),
    }));

    const tick = (now) => {
      let active = 0;
      const visible = [];
      animated.forEach((ball) => {
        const elapsed = now - start - ball.delay;
        if (elapsed < 0) { active++; return; }
        const t = Math.min(elapsed / ball.duration, 1);
        const pos = sampleRoute(ball.pts, t);
        const opacity = t < 0.07 ? t / 0.07 : 1;
        visible.push({ ...ball, x: pos.x, y: pos.y, opacity, done: t >= 1 });
        if (t < 1) active++;
      });
      setAnimatedBalls(visible);
      if (active > 0) rafRef.current = requestAnimationFrame(tick);
      else {
        rafRef.current = null;
        if (onComplete) onComplete();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const play = async () => {
    const wager = Number(bet);
    const balls = Number(ballCount);
    if (!wager || wager <= 0) { setError('Enter a bet greater than 0'); return; }
    if ((user?.balance ?? 0) < wager) { setError('Insufficient balance'); return; }
    setError('');
    setLoading(true);
    setTotalWin(null);
    try {
      const { data } = await api.post('/games/plinko', { betAmount: wager, rows, risk, ballCount: balls });
      const slots = MULTS[rows]?.[risk] || [];
      const deductedBalance = data.newBalance - (data.totalWin ?? 0);
      updateBalance(deductedBalance);
      animateResults(data.results || [], slots.length || rows + 1, () => {
        setResults(data.results || []);
        setTotalWin(data.totalWin ?? 0);
        updateBalance(data.newBalance);
      });
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Plinko failed');
    } finally {
      setLoading(false);
    }
  };

  const slots = MULTS[rows]?.[risk] || [];
  const pocketCount = slots.length || rows + 1;
  const pocketWPct = (board.playWidth / pocketCount / BW) * 100;
  const laneLeftPct = (SIDE / BW) * 100;

  return (
    <div className="plinko-page">
      <div className="plinko-scanlines" />

      <div className="plinko-layout">

        {/* ── LEFT PANEL ──────────────────────────────── */}
        <aside className="plinko-panel">
          <div className="panel-title">
            <span>PLINKO</span>
            <small>Royal Pyramid</small>
          </div>

          <div className="ctrl-group">
            <label>BET ($)</label>
            <div className="num-row">
              <button onClick={() => setBet(b => Math.max(1, b - 1))} disabled={loading}>−</button>
              <input type="number" value={bet} min="1" onChange={e => setBet(Number(e.target.value))} disabled={loading} />
              <button onClick={() => setBet(b => b + 1)} disabled={loading}>+</button>
            </div>
            <div className="chip-strip">
              {[1,5,10,25,50].map(v => (
                <button key={v} className={`cs ${bet===v?'on':''}`} onClick={() => setBet(v)} disabled={loading}>${v}</button>
              ))}
            </div>
          </div>

          <div className="ctrl-group">
            <label>ROWS</label>
            <div className="chip-strip">
              {[8,12,16].map(v => (
                <button key={v} className={`cs ${rows===v?'on':''}`} onClick={() => setRows(v)} disabled={loading}>{v}</button>
              ))}
            </div>
          </div>

          <div className="ctrl-group">
            <label>RISK</label>
            <div className="chip-strip">
              {['low','medium','high'].map(v => (
                <button key={v} className={`cs ${risk===v?'on':''}`} onClick={() => setRisk(v)} disabled={loading}>{v}</button>
              ))}
            </div>
          </div>

          <div className="ctrl-group">
            <label>BALLS (1–20)</label>
            <div className="num-row">
              <button onClick={() => setBallCount(b => Math.max(1, b - 1))} disabled={loading}>−</button>
              <input type="number" min="1" max="20" value={ballCount} onChange={e => setBallCount(Math.min(20, Math.max(1, Number(e.target.value))))} disabled={loading} />
              <button onClick={() => setBallCount(b => Math.min(20, b + 1))} disabled={loading}>+</button>
            </div>
          </div>

          <button className="drop-btn" onClick={play} disabled={loading}>
            {loading ? 'Dropping…' : '▼ Drop Balls'}
          </button>

          <div className="balance-pill">
            <span>Balance</span>
            <strong>${(user?.balance ?? 0).toFixed(2)}</strong>
          </div>

          {error && <div className="plinko-err">⚠ {error}</div>}

          {totalWin !== null && (
            <div className="win-card">
              <span className="wc-label">Last Drop</span>
              <span className="wc-value">${Number(totalWin).toFixed(2)}</span>
              <span className="wc-sub">{results.length} ball{results.length !== 1 ? 's' : ''}</span>
            </div>
          )}

          {results.length > 0 && (
            <div className="ball-log">
              {results.map((r, i) => (
                <div key={i} className="bl-row">
                  <span className="bl-n">#{i + 1}</span>
                  <span className="bl-m" style={{ color: multColor(r.multiplier) }}>{r.multiplier}x</span>
                  <span className="bl-w">${Number(r.win).toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* ── BOARD ───────────────────────────────────── */}
        <div className="plinko-board-wrap">
          <div className="plinko-board">
            <div className="drop-chute" />

            <svg
              className="board-svg"
              viewBox={`0 0 ${BW} ${BH}`}
              preserveAspectRatio="xMidYMid meet"
              aria-label="Plinko board"
            >
              <defs>
                <radialGradient id="bg" cx="50%" cy="0%" r="60%">
                  <stop offset="0%" stopColor="rgba(251,191,36,0.14)" />
                  <stop offset="100%" stopColor="transparent" />
                </radialGradient>
                <radialGradient id="ball-grd" cx="35%" cy="35%" r="75%">
                  <stop offset="0%" stopColor="#fef3c7" />
                  <stop offset="40%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#ea580c" />
                </radialGradient>
              </defs>

              <rect width={BW} height={BH} fill="url(#bg)" />

              {/* Pyramid outline */}
              <path
                d={`M ${BW/2} ${TOP - 18} L ${SIDE} ${BH - BOT + 2} L ${BW - SIDE} ${BH - BOT + 2} Z`}
                fill="rgba(30,41,59,0.18)"
                stroke="rgba(96,165,250,0.45)"
                strokeWidth="1.6"
              />

              {/* Pins */}
              {board.pins.map((p, i) => (
                <g key={i}>
                  <circle cx={p.x} cy={p.y} r="6.5" fill="rgba(251,191,36,0.18)" />
                  <circle cx={p.x} cy={p.y} r="3.8" fill="#f8fafc" stroke="#fbbf24" strokeWidth="0.9" />
                </g>
              ))}

              {/* Balls */}
              {animatedBalls.map(ball => (
                <g key={ball.id} opacity={ball.opacity}>
                  <circle cx={ball.x} cy={ball.y} r="8.5" fill="rgba(251,191,36,0.3)" />
                  <circle cx={ball.x} cy={ball.y} r="5.2" fill="url(#ball-grd)" filter="drop-shadow(0 0 4px rgba(251,191,36,0.6))" />
                </g>
              ))}
            </svg>

            {/* Bucket row — percentage-aligned with SVG viewBox */}
            <div className="bucket-row">
              {slots.map((m, i) => (
                <div
                  key={i}
                  className="bucket"
                  style={{
                    left: `${laneLeftPct + i * pocketWPct}%`,
                    width: `${pocketWPct}%`,
                  }}
                >
                  <span style={{ color: multColor(m) }}>{m}x</span>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Plinko;
