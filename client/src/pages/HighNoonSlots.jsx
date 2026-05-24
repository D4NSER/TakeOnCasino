import React, { useEffect, useMemo, useRef, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import './HighNoonSlots.css';

const EMPTY_GRID = Array.from({ length: 5 }, () => Array.from({ length: 3 }, () => '?'));
const SPIN_SYMBOLS = ['Q', 'K', 'A', 'BOOT', 'WHISKEY', 'HAT', 'DYNAMITE', 'REVOLVER', 'HORSE', 'ARTHUR', 'SHERIFF', 'WANTED'];

const symbolMeta = {
  Q: { label: 'Q', className: 'low', icon: 'Q' },
  K: { label: 'K', className: 'low', icon: 'K' },
  A: { label: 'A', className: 'low', icon: 'A' },
  BOOT: { label: 'Boot', className: 'mid', icon: '🥾' },
  WHISKEY: { label: 'Whiskey', className: 'mid', icon: '🥃' },
  HAT: { label: 'Hat', className: 'mid', icon: '🎩' },
  DYNAMITE: { label: 'Dynamite', className: 'high', icon: '🧨' },
  REVOLVER: { label: 'Revolver', className: 'high', icon: '🔫' },
  HORSE: { label: 'Horse', className: 'high', icon: '🐎' },
  ARTHUR: { label: 'Arthur', className: 'epic', icon: '🎭' },
  SHERIFF: { label: 'Sheriff Wild', className: 'wild', icon: '⭐' },
  WANTED: { label: 'Wanted Scatter', className: 'scatter', icon: '🪧' },
  '?': { label: 'Unknown', className: 'muted', icon: '?' },
};

const quickBets = [1, 2, 5, 10, 20, 50];

const flattenLines = (steps = []) => steps.flatMap((step) => step.winningLines || []);

const HighNoonSlots = () => {
  const { user, updateBalance } = useAuth();
  const [bet, setBet] = useState(10);
  const [grid, setGrid] = useState(EMPTY_GRID);
  const [message, setMessage] = useState('Load the reel. Chase cascades.');
  const [spinning, setSpinning] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [spinningColumns, setSpinningColumns] = useState([]);
  const [cascadeStep, setCascadeStep] = useState(0);
  const [currentLines, setCurrentLines] = useState([]);
  const [lastWin, setLastWin] = useState(0);
  const [freeSpins, setFreeSpins] = useState(0);
  const [powerups, setPowerups] = useState({ sheriffCount: 0, scatterCount: 0, cascadeCount: 0 });
  const [resultPopup, setResultPopup] = useState({ visible: false, type: 'neutral', text: '' });

  const randomTimerRef = useRef(null);
  const resolveTimerRef = useRef(null);
  const spinningColumnsRef = useRef([]);
  const popupTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (randomTimerRef.current) clearInterval(randomTimerRef.current);
      if (resolveTimerRef.current) clearTimeout(resolveTimerRef.current);
      if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
    };
  }, []);

  const isBusy = spinning || resolving;

  const randomGrid = () =>
    Array.from({ length: 5 }, () => {
      return Array.from({ length: 3 }, () => SPIN_SYMBOLS[Math.floor(Math.random() * SPIN_SYMBOLS.length)]);
    });

  const winningCells = useMemo(() => {
    const set = new Set();
    currentLines.forEach((line) => {
      (line.positions || []).forEach(([reel, row]) => set.add(`${reel}-${row}`));
    });
    return set;
  }, [currentLines]);

  const setBetSafe = (next) => {
    const value = Number(next);
    if (Number.isNaN(value)) return;
    setBet(Math.max(1, Math.round(value * 100) / 100));
  };

  const resolveCascades = (steps, finalGrid, summary) => {
    if (!steps.length) {
      setGrid(finalGrid);
      setCurrentLines([]);
      setCascadeStep(0);
      setResolving(false);
      setMessage(summary);
      return;
    }

    setResolving(true);
    let idx = 0;
    const playStep = () => {
      const step = steps[idx];
      setCascadeStep(step.multiplier);
      setGrid(step.grid);
      setCurrentLines(step.winningLines || []);
      setMessage(`Cascade x${step.multiplier} • Win $${Number(step.win || 0).toFixed(2)}`);

      idx += 1;
      if (idx >= steps.length) {
        resolveTimerRef.current = setTimeout(() => {
          setGrid(finalGrid);
          setCurrentLines([]);
          setCascadeStep(0);
          setResolving(false);
          setMessage(summary);
        }, 720);
        return;
      }

      resolveTimerRef.current = setTimeout(playStep, 720);
    };

    playStep();
  };

  const spin = async () => {
    if (isBusy) return;
    if (!freeSpins && user?.balance < bet) {
      setMessage('Insufficient balance for this bet.');
      return;
    }

    setSpinning(true);
    setSpinningColumns([0, 1, 2, 3, 4]);
    spinningColumnsRef.current = [0, 1, 2, 3, 4];
    setLastWin(0);
    setCurrentLines([]);
    setCascadeStep(0);
    setMessage(freeSpins ? `Free Spin • ${freeSpins} left` : 'Spinning...');
    setResultPopup({ visible: false, type: 'neutral', text: '' });

    randomTimerRef.current = setInterval(() => {
      const activeCols = spinningColumnsRef.current;
      setGrid((prev) =>
        prev.map((reel, reelIdx) =>
          activeCols.includes(reelIdx)
            ? Array.from({ length: 3 }, () => SPIN_SYMBOLS[Math.floor(Math.random() * SPIN_SYMBOLS.length)])
            : reel
        )
      );
    }, 80);

    try {
      const minSpinMs = 1300;
      const [{ data }] = await Promise.all([
        api.post('/games/highnoonslots/spin', { betAmount: Number(bet) }),
        new Promise((resolve) => setTimeout(resolve, minSpinMs)),
      ]);

      const steps = data.cascadeSteps || [];
      const summaryParts = [];
      const totalWin = Number(data.totalWin || 0);

      if (data.freeSpinsAwarded > 0) {
        summaryParts.push(`+${data.freeSpinsAwarded} free spins`);
      }
      if (totalWin > 0) {
        summaryParts.push(`won $${totalWin.toFixed(2)}`);
      }
      if (!summaryParts.length) {
        summaryParts.push('No hit this round');
      }
      summaryParts.push(`${data.freeSpins} free spins ready`);

      setPowerups(data.powerups || { sheriffCount: 0, scatterCount: 0, cascadeCount: 0 });
      setFreeSpins(data.freeSpins || 0);
      setLastWin(totalWin);
      updateBalance(data.newBalance);
      const popupType = totalWin > 0 ? 'win' : 'lose';
      const popupText = totalWin > 0 ? `WIN +$${totalWin.toFixed(2)}` : 'MISS';
      setResultPopup({ visible: true, type: popupType, text: popupText });
      if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
      popupTimerRef.current = setTimeout(() => {
        setResultPopup((prev) => ({ ...prev, visible: false }));
      }, 1700);

      const summary = summaryParts.join(' • ');
      const finalGrid = data.grid || EMPTY_GRID;
      const stopOrder = [0, 1, 2, 3, 4];
      stopOrder.forEach((col, idx) => {
        setTimeout(() => {
          spinningColumnsRef.current = spinningColumnsRef.current.filter((c) => c !== col);
          setSpinningColumns([...spinningColumnsRef.current]);
          setGrid((prev) => prev.map((reel, reelIdx) => (reelIdx === col ? finalGrid[col] : reel)));

          if (idx === stopOrder.length - 1) {
            if (randomTimerRef.current) clearInterval(randomTimerRef.current);
            setSpinning(false);
            resolveCascades(steps, finalGrid, summary);
          }
        }, 180 * idx);
      });
    } catch (error) {
      if (randomTimerRef.current) clearInterval(randomTimerRef.current);
      spinningColumnsRef.current = [];
      setSpinningColumns([]);
      setMessage(error?.response?.data?.error?.message || 'Spin failed');
      setResultPopup({ visible: true, type: 'lose', text: 'ERROR' });
      setResolving(false);
      setSpinning(false);
    }
  };

  const roundLines = useMemo(() => flattenLines([{ winningLines: currentLines }]), [currentLines]);

  return (
    <div className="highnoon-page">
      <div className="highnoon-screen">
        {resultPopup.visible && (
          <div className={`result-popout ${resultPopup.type}`}>
            {resultPopup.text}
          </div>
        )}
        <header className="highnoon-header">
          <div>
            <p className="highnoon-eyebrow">Balatro Side Table</p>
            <h1>Cascade Slots</h1>
            <p className="highnoon-sub">Tumbles, wild stars, and scatter trails.</p>
          </div>
          <div className="highnoon-bank">
            <span>Balance</span>
            <strong>${Number(user?.balance || 0).toFixed(2)}</strong>
          </div>
        </header>

        <section className="highnoon-meta">
          <div className="meta-card">
            <span>Last Win</span>
            <strong>${lastWin.toFixed(2)}</strong>
          </div>
          <div className="meta-card">
            <span>Free Spins</span>
            <strong>{freeSpins}</strong>
          </div>
          <div className="meta-card">
            <span>Cascade Stage</span>
            <strong>{cascadeStep || '-'}</strong>
          </div>
        </section>

        <section className={`reel-board ${isBusy ? 'busy' : ''}`}>
          {grid.map((reel, reelIndex) => (
            <div key={reelIndex} className={`reel-column ${spinningColumns.includes(reelIndex) ? 'spinning' : ''}`}>
              {reel.map((symbol, rowIndex) => {
                const meta = symbolMeta[symbol] || symbolMeta['?'];
                const hit = winningCells.has(`${reelIndex}-${rowIndex}`);
                return (
                  <div key={`${reelIndex}-${rowIndex}`} className={`reel-cell ${meta.className} ${hit ? 'hit' : ''}`}>
                    <span className="cell-icon">{meta.icon}</span>
                    <span className="cell-label">{meta.label}</span>
                  </div>
                );
              })}
            </div>
          ))}
        </section>

        <section className="highnoon-powerups">
          <div className="power-card">
            <span>Sheriff Wilds</span>
            <strong>{powerups.sheriffCount || 0}</strong>
          </div>
          <div className="power-card">
            <span>Scatters</span>
            <strong>{powerups.scatterCount || 0}</strong>
          </div>
          <div className="power-card">
            <span>Cascades</span>
            <strong>{powerups.cascadeCount || 0}</strong>
          </div>
        </section>

        <section className="highnoon-controls">
          <div className="bet-controls">
            <button onClick={() => setBetSafe(bet - 1)} disabled={isBusy}>-</button>
            <input
              type="number"
              value={bet}
              min="1"
              onChange={(e) => setBetSafe(e.target.value)}
              disabled={isBusy}
            />
            <button onClick={() => setBetSafe(bet + 1)} disabled={isBusy}>+</button>
          </div>
          <div className="quick-bets">
            {quickBets.map((value) => (
              <button key={value} onClick={() => setBet(value)} disabled={isBusy}>
                ${value}
              </button>
            ))}
          </div>
          <button className="spin-trigger" onClick={spin} disabled={isBusy}>
            {isBusy ? 'Resolving...' : freeSpins ? `Use Free Spin (${freeSpins})` : 'Spin'}
          </button>
        </section>

        <footer className="highnoon-message">{message}</footer>

        <section className="highnoon-lines">
          <h3>Winning Lines</h3>
          {!roundLines.length ? <p>No active line.</p> : roundLines.map((line, idx) => (
            <div key={`${line.symbol}-${idx}`} className="line-row">
              <span>{line.symbol}</span>
              <span>{line.count} reels</span>
              <span>x{line.multiplier}</span>
              <span>${Number(line.win).toFixed(2)}</span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
};

export default HighNoonSlots;
