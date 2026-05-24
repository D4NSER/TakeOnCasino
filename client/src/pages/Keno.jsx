import React, { useState, useRef } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import './Keno.css';

const TOTAL = 80;
const MAX_PICKS = 10;
const DRAW_COUNT = 20;

const PAYOUT = {
  1:  [0, 3.72],
  2:  [0, 0, 12],
  3:  [0, 0, 1.5, 20],
  4:  [0, 0, 1,   5,   75],
  5:  [0, 0, 0,   3,   15,  100],
  6:  [0, 0, 0,   1.5, 6,   60,  300],
  7:  [0, 0, 0,   0.5, 3,   25,  200, 2000],
  8:  [0, 0, 0,   0,   2,   12,  80,  600,  5000],
  9:  [0, 0, 0,   0,   1.5, 8,   40,  250,  2500, 15000],
  10: [0, 0, 0,   0,   0.5, 4,   20,  100,  800,  5000,  50000],
};

const Keno = () => {
  const { user, updateBalance } = useAuth();
  const [bet, setBet] = useState(10);
  const [picks, setPicks] = useState(new Set());
  const [phase, setPhase] = useState('pick');         // pick | drawing | result
  const [drawn, setDrawn] = useState([]);
  const [drawnSoFar, setDrawnSoFar] = useState([]);   // for animation
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const drawTimerRef = useRef(null);

  const togglePick = (n) => {
    if (phase !== 'pick') return;
    setPicks(prev => {
      const next = new Set(prev);
      if (next.has(n)) { next.delete(n); return next; }
      if (next.size >= MAX_PICKS) return prev;
      next.add(n);
      return next;
    });
  };

  const quickPick = () => {
    if (phase !== 'pick') return;
    const all = Array.from({ length: TOTAL }, (_, i) => i + 1);
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    setPicks(new Set(all.slice(0, 10)));
  };

  const clearPicks = () => {
    if (phase !== 'pick') return;
    setPicks(new Set());
  };

  const play = async () => {
    if (loading || picks.size === 0) return;
    const wager = Number(bet);
    if (!wager || wager <= 0) { setError('Enter a bet'); return; }
    if ((user?.balance ?? 0) < wager) { setError('Insufficient balance'); return; }
    setError('');
    setLoading(true);
    setPhase('drawing');
    setDrawnSoFar([]);

    try {
      const { data } = await api.post('/games/keno', { betAmount: wager, picks: [...picks] });
      setDrawn(data.drawn);
      updateBalance(data.newBalance);

      // Animate numbers appearing one by one
      let idx = 0;
      const revealNext = () => {
        if (idx >= data.drawn.length) {
          setResult(data);
          setPhase('result');
          setLoading(false);
          return;
        }
        setDrawnSoFar(prev => [...prev, data.drawn[idx]]);
        idx++;
        drawTimerRef.current = setTimeout(revealNext, 120);
      };
      drawTimerRef.current = setTimeout(revealNext, 300);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Failed to play');
      setPhase('pick');
      setLoading(false);
    }
  };

  const reset = () => {
    setPhase('pick');
    setDrawn([]);
    setDrawnSoFar([]);
    setResult(null);
    setError('');
  };

  const n = picks.size;
  const payRow = n > 0 ? PAYOUT[n] : null;

  const numState = (num) => {
    const isPick = picks.has(num);
    const isDrawn = drawnSoFar.includes(num);
    if (isPick && isDrawn) return 'match';
    if (isPick)            return 'pick';
    if (isDrawn)           return 'drawn';
    return 'none';
  };

  return (
    <div className="keno-page">
      <div className="keno-scanlines" />
      <div className="keno-layout">

        {/* ── Left panel ── */}
        <aside className="keno-panel">
          <div className="keno-panel-title">
            <span>KENO</span>
            <small>Pick Your Numbers</small>
          </div>

          <div className="k-ctrl">
            <label>BET ($)</label>
            <div className="k-num-row">
              <button onClick={() => setBet(b => Math.max(1, b - 1))} disabled={phase !== 'pick'}>−</button>
              <input type="number" min="1" value={bet} onChange={e => setBet(Number(e.target.value))} disabled={phase !== 'pick'} />
              <button onClick={() => setBet(b => b + 1)} disabled={phase !== 'pick'}>+</button>
            </div>
            <div className="k-chips">
              {[1, 5, 10, 25, 50].map(v => (
                <button key={v} className={`kc ${bet === v ? 'on' : ''}`} onClick={() => setBet(v)} disabled={phase !== 'pick'}>${v}</button>
              ))}
            </div>
          </div>

          <div className="k-pick-info">
            <span className="kpi-count">{picks.size} / {MAX_PICKS}</span>
            <span className="kpi-label">numbers selected</span>
          </div>

          <div className="k-quick-btns">
            <button className="kq-btn" onClick={quickPick} disabled={phase !== 'pick'}>Quick Pick</button>
            <button className="kq-btn kq-clear" onClick={clearPicks} disabled={phase !== 'pick'}>Clear</button>
          </div>

          {payRow && (
            <div className="k-payout-table">
              <span className="kpt-label">PAYOUTS ({picks.size} picks)</span>
              {payRow.map((m, hits) => m > 0 && (
                <div
                  key={hits}
                  className={`kpt-row ${result?.hits === hits ? 'kpt-hit' : ''}`}
                >
                  <span className="kpt-hits">{hits} hits</span>
                  <span className="kpt-mult">{m}×</span>
                  <span className="kpt-win">${(Number(bet || 0) * m).toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="k-balance">
            <span>Balance</span>
            <strong>${(user?.balance ?? 0).toFixed(2)}</strong>
          </div>

          {error && <div className="k-error">⚠ {error}</div>}

          {phase === 'pick' && (
            <button className="k-play-btn" onClick={play} disabled={picks.size === 0}>
              ▶ PLAY
            </button>
          )}
          {phase === 'drawing' && (
            <button className="k-play-btn" disabled>Drawing…</button>
          )}
          {phase === 'result' && (
            <>
              <div className={`k-result ${result.win > 0 ? 'win' : 'lose'}`}>
                <span className="kr-hits">{result.hits} / {picks.size} hits</span>
                <span className="kr-mult">{result.multiplier > 0 ? `${result.multiplier}×` : 'No match'}</span>
                {result.win > 0 && <span className="kr-win">+${Number(result.win).toFixed(2)}</span>}
              </div>
              <button className="k-play-btn k-play-again" onClick={reset}>Play Again</button>
            </>
          )}
        </aside>

        {/* ── Number grid ── */}
        <div className="keno-grid-area">
          <div className="keno-draw-info">
            {phase === 'drawing' && <span>{drawnSoFar.length} / {DRAW_COUNT} drawn</span>}
            {phase === 'result' && <span>{result.hits} match{result.hits !== 1 ? 'es' : ''} — {DRAW_COUNT} numbers drawn</span>}
            {phase === 'pick' && <span>Select 1–{MAX_PICKS} numbers, then click PLAY</span>}
          </div>
          <div className="keno-grid">
            {Array.from({ length: TOTAL }, (_, i) => i + 1).map(num => {
              const st = numState(num);
              return (
                <button
                  key={num}
                  className={`keno-num kn-${st}`}
                  onClick={() => togglePick(num)}
                  disabled={phase !== 'pick' && st !== 'pick'}
                >
                  {num}
                </button>
              );
            })}
          </div>
          <div className="keno-legend">
            <span className="kl-item kn-pick">▪ Your picks</span>
            <span className="kl-item kn-drawn">▪ Drawn</span>
            <span className="kl-item kn-match">▪ Match!</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Keno;
