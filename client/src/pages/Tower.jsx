import React, { useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import './Tower.css';

const ROWS = 8;

const MULT_TABLE = {
  easy:   [1.30, 1.70, 2.20, 2.90, 3.80, 4.90, 6.40, 8.30],
  medium: [1.60, 2.60, 4.20, 6.70, 10.8, 17.3, 27.7, 44.4],
  hard:   [1.80, 3.25, 5.85, 10.5, 18.9, 34.1, 61.4, 110.0],
};

const TILES_PER_ROW = { easy: 3, medium: 3, hard: 2 };

const Tower = () => {
  const { user, updateBalance } = useAuth();
  const [bet, setBet] = useState(10);
  const [difficulty, setDifficulty] = useState('medium');
  const [phase, setPhase] = useState('idle');          // idle | playing | bust | won
  const [currentRow, setCurrentRow] = useState(0);    // which row player is on (0=bottom)
  const [tilesPerRow, setTilesPerRow] = useState(3);
  const [safeClicks, setSafeClicks] = useState([]);    // [{row, tile}]
  const [allTraps, setAllTraps] = useState(null);      // revealed after game ends
  const [bustTile, setBustTile] = useState(null);      // {row, tile}
  const [multiplier, setMultiplier] = useState(null);
  const [win, setWin] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const mults = MULT_TABLE[difficulty];
  const tpr = TILES_PER_ROW[difficulty];

  const startGame = async () => {
    if (loading) return;
    const wager = Number(bet);
    if (!wager || wager <= 0) { setError('Enter a bet'); return; }
    if ((user?.balance ?? 0) < wager) { setError('Insufficient balance'); return; }
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/games/tower/start', { betAmount: wager, difficulty });
      setPhase('playing');
      setCurrentRow(0);
      setSafeClicks([]);
      setAllTraps(null);
      setBustTile(null);
      setMultiplier(null);
      setWin(null);
      setTilesPerRow(data.tilesPerRow);
      updateBalance(data.newBalance);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Failed to start');
    } finally {
      setLoading(false);
    }
  };

  const clickTile = async (tileIndex) => {
    if (phase !== 'playing' || loading) return;
    setLoading(true);
    try {
      const { data } = await api.post('/games/tower/climb', { tileIndex });
      if (data.safe) {
        setSafeClicks(prev => [...prev, { row: currentRow, tile: tileIndex }]);
        if (data.completed) {
          setCurrentRow(ROWS);
          setAllTraps(data.allTraps);
          setMultiplier(data.multiplier);
          setWin(data.win);
          updateBalance(data.newBalance);
          setPhase('won');
        } else {
          setCurrentRow(data.currentRow);
          setMultiplier(data.multiplier);
        }
      } else {
        setBustTile({ row: currentRow, tile: tileIndex });
        setAllTraps(data.allTraps);
        setPhase('bust');
      }
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Error');
    } finally {
      setLoading(false);
    }
  };

  const doCashout = async () => {
    if (phase !== 'playing' || loading || currentRow === 0) return;
    setLoading(true);
    try {
      const { data } = await api.post('/games/tower/cashout', {});
      setAllTraps(data.allTraps);
      setMultiplier(data.multiplier);
      setWin(data.win);
      updateBalance(data.newBalance);
      setPhase('won');
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Cashout failed');
    } finally {
      setLoading(false);
    }
  };

  const getTileState = (rowFromBottom, tileIdx) => {
    if (phase === 'idle') return 'idle';
    const safeHit = safeClicks.find(c => c.row === rowFromBottom && c.tile === tileIdx);
    if (safeHit) return 'safe';
    if (bustTile && bustTile.row === rowFromBottom && bustTile.tile === tileIdx) return 'bust';
    if (allTraps && allTraps[rowFromBottom]?.includes(tileIdx)) return 'trap';
    if (rowFromBottom === currentRow && phase === 'playing') return 'active';
    if (rowFromBottom < currentRow) return 'passed';
    return 'future';
  };

  // Rows displayed top-to-bottom = highest floor first = row ROWS-1 at top
  const displayRows = Array.from({ length: ROWS }, (_, i) => ROWS - 1 - i);

  const potentialWin = phase === 'playing' && currentRow > 0
    ? (Number(bet) * mults[currentRow - 1]).toFixed(2)
    : null;

  return (
    <div className="tower-page">
      <div className="tower-scanlines" />
      <div className="tower-layout">

        {/* ── Left panel ── */}
        <aside className="tower-panel">
          <div className="tower-panel-title">
            <span>TOWER</span>
            <small>Climb & Cash Out</small>
          </div>

          <div className="t-ctrl">
            <label>BET ($)</label>
            <div className="t-num-row">
              <button onClick={() => setBet(b => Math.max(1, b - 1))} disabled={phase === 'playing'}>−</button>
              <input type="number" min="1" value={bet} onChange={e => setBet(Number(e.target.value))} disabled={phase === 'playing'} />
              <button onClick={() => setBet(b => b + 1)} disabled={phase === 'playing'}>+</button>
            </div>
          </div>

          <div className="t-ctrl">
            <label>DIFFICULTY</label>
            <div className="t-chips">
              {['easy', 'medium', 'hard'].map(d => (
                <button
                  key={d} disabled={phase === 'playing'}
                  className={`tc ${difficulty === d ? 'on' : ''}`}
                  onClick={() => setDifficulty(d)}
                >{d}</button>
              ))}
            </div>
          </div>

          <div className="t-mult-table">
            <span className="tmt-label">PAYOUTS</span>
            {mults.map((m, i) => (
              <div key={i} className={`tmt-row ${phase === 'playing' && currentRow - 1 === i ? 'tmt-current' : ''}`}>
                <span className="tmt-floor">Floor {i + 1}</span>
                <span className="tmt-mult">{m}×</span>
                <span className="tmt-val">${(Number(bet || 0) * m).toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="t-balance">
            <span>Balance</span>
            <strong>${(user?.balance ?? 0).toFixed(2)}</strong>
          </div>

          {error && <div className="t-error">⚠ {error}</div>}
        </aside>

        {/* ── Tower board ── */}
        <div className="tower-main">
          <div className="tower-board">
            {displayRows.map(rowFromBottom => {
              const isActive = phase === 'playing' && rowFromBottom === currentRow;
              const mult = mults[rowFromBottom];
              return (
                <div key={rowFromBottom} className={`tower-row ${isActive ? 'row-active' : ''}`}>
                  <div className="tower-row-info">
                    <span className="tri-floor">{rowFromBottom + 1}</span>
                    <span className="tri-mult">{mult}×</span>
                  </div>
                  <div className="tower-tiles">
                    {Array.from({ length: tilesPerRow }, (_, ti) => {
                      const state = getTileState(rowFromBottom, ti);
                      return (
                        <button
                          key={ti}
                          className={`tower-tile ts-${state}`}
                          onClick={() => isActive && clickTile(ti)}
                          disabled={!isActive || loading}
                        >
                          {state === 'safe'   && '💎'}
                          {state === 'bust'   && '💣'}
                          {state === 'trap'   && '💣'}
                          {state === 'passed' && '✓'}
                          {(state === 'active' || state === 'future' || state === 'idle') && '?'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Action bar */}
          <div className="tower-actions">
            {phase === 'idle' && (
              <button className="t-btn t-btn-start" onClick={startGame} disabled={loading}>
                {loading ? 'Starting…' : '▲ START CLIMB'}
              </button>
            )}
            {phase === 'playing' && (
              <>
                <div className="t-potential">
                  {potentialWin ? `Cash out: $${potentialWin}` : 'Pick a tile to start climbing'}
                </div>
                <button
                  className="t-btn t-btn-cashout"
                  onClick={doCashout}
                  disabled={loading || currentRow === 0}
                >
                  CASH OUT {potentialWin ? `$${potentialWin}` : ''}
                </button>
              </>
            )}
            {phase === 'bust' && (
              <div className="t-outcome bust">
                <span>💣 BUSTED!</span>
                <button className="t-btn t-btn-start" onClick={startGame} disabled={loading}>Play Again</button>
              </div>
            )}
            {phase === 'won' && (
              <div className="t-outcome won">
                <span>🏆 {multiplier}× — +${Number(win).toFixed(2)}</span>
                <button className="t-btn t-btn-start" onClick={startGame} disabled={loading}>Play Again</button>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default Tower;
