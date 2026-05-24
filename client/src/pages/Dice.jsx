import React, { useState, useRef } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import './Dice.css';

const BET_TYPES = [
  { id: 'low',    label: 'LOW',    sub: '2–6',   payout: 2, prob: '41.7%', color: '#3b82f6' },
  { id: 'seven',  label: 'LUCKY 7', sub: 'total 7', payout: 5, prob: '16.7%', color: '#f59e0b' },
  { id: 'double', label: 'DOUBLES', sub: 'same face', payout: 5, prob: '16.7%', color: '#a855f7' },
  { id: 'high',   label: 'HIGH',   sub: '8–12',  payout: 2, prob: '41.7%', color: '#ef4444' },
];

const DOT_POSITIONS = {
  1: [[50, 50]],
  2: [[25, 25], [75, 75]],
  3: [[25, 25], [50, 50], [75, 75]],
  4: [[25, 25], [75, 25], [25, 75], [75, 75]],
  5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]],
  6: [[25, 22], [75, 22], [25, 50], [75, 50], [25, 78], [75, 78]],
};

const Die = ({ value, rolling, color = '#1e293b' }) => (
  <div className={`die ${rolling ? 'die-rolling' : ''} ${value ? `die-v${value}` : ''}`}>
    {value && !rolling && DOT_POSITIONS[value].map(([x, y], i) => (
      <span
        key={i}
        className="die-dot"
        style={{
          left: `${x}%`, top: `${y}%`,
          background: color,
          boxShadow: `0 0 6px ${color}88`,
        }}
      />
    ))}
  </div>
);

const Dice = () => {
  const { user, updateBalance } = useAuth();
  const [bet, setBet] = useState(10);
  const [betType, setBetType] = useState('seven');
  const [rolling, setRolling] = useState(false);
  const [dice, setDice] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const rollTimerRef = useRef(null);

  const roll = async () => {
    if (rolling) return;
    const wager = Number(bet);
    if (!wager || wager <= 0) { setError('Enter a bet'); return; }
    if ((user?.balance ?? 0) < wager) { setError('Insufficient balance'); return; }
    setError('');
    setResult(null);
    setDice(null);
    setRolling(true);

    try {
      const { data } = await api.post('/games/dice', { betAmount: wager, betType });

      // Show rolling animation, then reveal
      if (rollTimerRef.current) clearTimeout(rollTimerRef.current);
      rollTimerRef.current = setTimeout(() => {
        setDice(data.dice);
        setResult(data);
        updateBalance(data.newBalance);
        setHistory(prev => [data, ...prev.slice(0, 9)]);
        setRolling(false);
      }, 900);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Roll failed');
      setRolling(false);
    }
  };

  const selectedType = BET_TYPES.find(b => b.id === betType);

  return (
    <div className="dice-page">
      <div className="dice-scanlines" />
      <div className="dice-layout">

        {/* ── Left panel ── */}
        <aside className="dice-panel">
          <div className="dice-panel-title">
            <span>DICE</span>
            <small>Two Dice Bet</small>
          </div>

          <div className="d-ctrl">
            <label>BET ($)</label>
            <div className="d-num-row">
              <button onClick={() => setBet(b => Math.max(1, b - 1))} disabled={rolling}>−</button>
              <input type="number" min="1" value={bet} onChange={e => setBet(Number(e.target.value))} disabled={rolling} />
              <button onClick={() => setBet(b => b + 1)} disabled={rolling}>+</button>
            </div>
            <div className="d-chips">
              {[1, 5, 10, 25, 50].map(v => (
                <button key={v} className={`dc ${bet === v ? 'on' : ''}`} onClick={() => setBet(v)} disabled={rolling}>${v}</button>
              ))}
            </div>
          </div>

          <div className="d-ctrl">
            <label>BET TYPE</label>
            <div className="d-bet-types">
              {BET_TYPES.map(bt => (
                <button
                  key={bt.id}
                  className={`dbt ${betType === bt.id ? 'on' : ''}`}
                  style={{ '--bt-color': bt.color }}
                  onClick={() => setBetType(bt.id)}
                  disabled={rolling}
                >
                  <span className="dbt-label">{bt.label}</span>
                  <span className="dbt-sub">{bt.sub}</span>
                  <span className="dbt-pay">{bt.payout}× · {bt.prob}</span>
                </button>
              ))}
            </div>
          </div>

          {selectedType && (
            <div className="d-potential">
              <span>Potential win</span>
              <strong>${(Number(bet || 0) * selectedType.payout).toFixed(2)}</strong>
            </div>
          )}

          <button className="d-roll-btn" onClick={roll} disabled={rolling}>
            {rolling ? '🎲 Rolling…' : '🎲 ROLL'}
          </button>

          <div className="d-balance">
            <span>Balance</span>
            <strong>${(user?.balance ?? 0).toFixed(2)}</strong>
          </div>

          {error && <div className="d-error">⚠ {error}</div>}

          {history.length > 0 && (
            <div className="d-history">
              <span className="dh-label">HISTORY</span>
              {history.map((h, i) => (
                <div key={i} className={`dh-row ${h.won ? 'dh-win' : 'dh-lose'}`}>
                  <span>{h.dice[0]}+{h.dice[1]}={h.total}</span>
                  <span>{h.won ? `+$${Number(h.win).toFixed(2)}` : '—'}</span>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* ── Dice area ── */}
        <div className="dice-main">
          <div className="dice-table">
            <div className="dice-pair">
              <Die value={dice?.[0] ?? null} rolling={rolling} />
              <Die value={dice?.[1] ?? null} rolling={rolling} />
            </div>

            {result && !rolling && (
              <div className={`dice-verdict ${result.won ? 'won' : 'lost'}`}>
                <span className="dv-total">Total: {result.total}</span>
                <span className="dv-outcome">{result.won ? `WIN ${result.payout}×` : 'LOSE'}</span>
                {result.won && <span className="dv-win">+${Number(result.win).toFixed(2)}</span>}
              </div>
            )}

            {!result && !rolling && (
              <div className="dice-hint">Choose a bet type and roll the dice</div>
            )}
          </div>

          {/* Bet type guide */}
          <div className="dice-guide">
            {BET_TYPES.map(bt => (
              <div
                key={bt.id}
                className={`dg-card ${betType === bt.id ? 'dg-selected' : ''}`}
                style={{ '--bt-color': bt.color }}
                onClick={() => !rolling && setBetType(bt.id)}
              >
                <span className="dg-label">{bt.label}</span>
                <span className="dg-sub">{bt.sub}</span>
                <span className="dg-payout">{bt.payout}× payout</span>
                <span className="dg-prob">{bt.prob} chance</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dice;
