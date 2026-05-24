import React, { useState, useRef, useEffect } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import './VideoPoker.css';

const PAY_TABLE = [
  { hand: 'Royal Flush',     mult: 800, desc: 'A K Q J 10 of same suit' },
  { hand: 'Straight Flush',  mult: 50,  desc: '5 consecutive, same suit' },
  { hand: 'Four of a Kind',  mult: 25,  desc: '4 cards of same rank' },
  { hand: 'Full House',      mult: 9,   desc: '3 of a kind + a pair' },
  { hand: 'Flush',           mult: 6,   desc: '5 cards of same suit' },
  { hand: 'Straight',        mult: 4,   desc: '5 consecutive ranks' },
  { hand: 'Three of a Kind', mult: 3,   desc: '3 cards of same rank' },
  { hand: 'Two Pair',        mult: 2,   desc: 'Two separate pairs' },
  { hand: 'Jacks or Better', mult: 1,   desc: 'Pair of J, Q, K, or A' },
];

const QUICK_BETS = [1, 5, 10, 25, 50, 100];

const SUIT_SYMBOL = { '♠': '♠', '♣': '♣', '♥': '♥', '♦': '♦' };

// Rank to display nicely in card corner
const rankDisplay = (rank) => rank;

const isRed = (suit) => suit === '♥' || suit === '♦';

// ── Single card component ────────────────────────────────────────────
const PlayingCard = ({ card, held, faceDown, highlight, flippingOut, flippingIn, onClick }) => {
  if (faceDown) {
    return (
      <div className="pc pc-back" onClick={onClick}>
        <div className="pc-back-inner" />
      </div>
    );
  }

  const red = isRed(card.suit);

  return (
    <div
      className={[
        'pc',
        red ? 'pc-red' : 'pc-black',
        held ? 'pc-held' : '',
        highlight ? 'pc-win' : '',
        flippingOut ? 'pc-flip-out' : '',
        flippingIn ? 'pc-flip-in' : '',
      ].filter(Boolean).join(' ')}
      onClick={onClick}
      role="button"
      aria-pressed={held}
    >
      {/* Top-left corner */}
      <div className="pc-corner pc-tl">
        <div className="pc-rank">{rankDisplay(card.rank)}</div>
        <div className="pc-suit-sm">{card.suit}</div>
      </div>

      {/* Center pip */}
      <div className="pc-center">
        <span className="pc-suit-lg">{card.suit}</span>
        <span className="pc-rank-lg">{card.rank}</span>
      </div>

      {/* Bottom-right corner (rotated) */}
      <div className="pc-corner pc-br">
        <div className="pc-rank">{rankDisplay(card.rank)}</div>
        <div className="pc-suit-sm">{card.suit}</div>
      </div>

      {held && <div className="pc-hold-label">HOLD</div>}
    </div>
  );
};

// ── Main component ───────────────────────────────────────────────────
const VideoPoker = () => {
  const { user, updateBalance } = useAuth();
  const [bet, setBet] = useState(10);
  const [phase, setPhase] = useState('idle');   // idle | dealt | drawing | result
  const [hand, setHand] = useState([]);
  const [held, setHeld] = useState([false,false,false,false,false]);
  const [replacing, setReplacing] = useState([]); // indices being discarded (drawing phase)
  const [freshCards, setFreshCards] = useState([]); // indices that just arrived (result phase)
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const drawTimeoutRef = useRef(null);

  useEffect(() => () => { if (drawTimeoutRef.current) clearTimeout(drawTimeoutRef.current); }, []);

  const canChangeBet = phase === 'idle' || phase === 'result';

  const deal = async () => {
    if (loading) return;
    const wager = Number(bet);
    if (!wager || wager <= 0) { setError('Enter a valid bet'); return; }
    if ((user?.balance ?? 0) < wager) { setError('Insufficient balance'); return; }
    setError('');
    setResult(null);
    setReplacing([]);
    setFreshCards([]);
    setPhase('idle');   // reset before await so phase+result are never out of sync
    setLoading(true);
    try {
      const { data } = await api.post('/games/video-poker/deal', { betAmount: wager });
      setHand(data.hand);
      setHeld([false,false,false,false,false]);
      setPhase('dealt');
      updateBalance(data.newBalance);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Deal failed');
    } finally {
      setLoading(false);
    }
  };

  const draw = async () => {
    if (loading || phase !== 'dealt') return;
    const holdIndices = held.reduce((acc, h, i) => (h ? [...acc, i] : acc), []);
    const drawIndices = held.map((h, i) => (!h ? i : -1)).filter(i => i >= 0);

    // Animate the non-held cards flipping out
    setReplacing(drawIndices);
    setPhase('drawing');
    setLoading(true);

    try {
      const { data } = await api.post('/games/video-poker/draw', { holdIndices });
      // Short delay so flip-out animation plays
      if (drawTimeoutRef.current) clearTimeout(drawTimeoutRef.current);
      drawTimeoutRef.current = setTimeout(() => {
        setHand(data.hand);
        setResult({ handName: data.handName, multiplier: data.multiplier, win: data.win });
        setReplacing([]);
        setFreshCards(drawIndices); // mark newly arrived cards for pop-in animation
        setPhase('result');
        updateBalance(data.newBalance);
        setLoading(false);
        // Clear fresh markers after animation completes
        setTimeout(() => setFreshCards([]), 700);
      }, 340);
    } catch (e) {
      setReplacing([]);
      setPhase('dealt');
      setError(e.response?.data?.error?.message || 'Draw failed');
      setLoading(false);
    }
  };

  const toggleHold = (i) => {
    if (phase !== 'dealt') return;
    setHeld(prev => prev.map((h, idx) => (idx === i ? !h : h)));
  };

  const isWin = result?.multiplier > 0;

  const phaseMsg = () => {
    if (phase === 'idle')    return 'Place your bet and click DEAL to start.';
    if (phase === 'dealt')   return 'Click any card to HOLD it, then click DRAW to replace the rest.';
    if (phase === 'drawing') return 'Drawing new cards…';
    if (phase === 'result' && result) {
      if (isWin) return `${result.handName} — you win $${Number(result.win).toFixed(2)}!`;
      return `${result.handName} — no payout. Deal again?`;
    }
    return '';
  };

  return (
    <div className="vp-page">
      <div className="vp-scanlines" />

      <div className="vp-screen">
        {/* ── Header ── */}
        <header className="vp-header">
          <div className="vp-title">
            <p className="vp-eyebrow">Balatro Table</p>
            <h1>Video Poker <span>Jacks or Better</span></h1>
          </div>
          <div className="vp-balance">
            <span>Balance</span>
            <strong>${Number(user?.balance || 0).toFixed(2)}</strong>
          </div>
        </header>

        {/* ── Status bar ── */}
        <div className={`vp-status ${phase === 'result' && result && isWin ? 'status-win' : phase === 'result' && result ? 'status-lose' : 'status-info'}`}>
          {phaseMsg()}
        </div>

        {/* ── Win banner ── */}
        {phase === 'result' && result && (
          <div className={`vp-banner ${isWin ? 'banner-win' : 'banner-lose'}`}>
            <span className="banner-hand">{result.handName}</span>
            {isWin && <span className="banner-amount">+${Number(result.win).toFixed(2)}</span>}
          </div>
        )}

        {/* ── Main layout: cards + pay table ── */}
        <div className="vp-main">

          {/* Cards */}
          <div className="vp-cards-area">
            <div className="vp-cards">
              {Array.from({ length: 5 }, (_, i) => {
                const card = hand[i];
                const isHeld = held[i];
                const isReplacing = replacing.includes(i);
                const isFresh = freshCards.includes(i);
                return (
                  <div key={i} className="vp-slot">
                    <PlayingCard
                      card={card}
                      held={isHeld}
                      faceDown={phase === 'idle' || !card}
                      highlight={phase === 'result' && isWin}
                      flippingOut={isReplacing && phase === 'drawing'}
                      flippingIn={isFresh}
                      onClick={() => toggleHold(i)}
                    />
                    {phase === 'dealt' && (
                      <div className={`hold-hint ${isHeld ? 'hold-hint-active' : ''}`}>
                        {isHeld ? '★ HELD' : 'tap to hold'}
                      </div>
                    )}
                    {phase === 'drawing' && isReplacing && (
                      <div className="hold-hint draw-label">drawing…</div>
                    )}
                    {phase === 'drawing' && !isReplacing && (
                      <div className="hold-hint hold-hint-active">KEPT</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pay table sidebar */}
          <aside className="vp-pay-table">
            <h3>Pay Table</h3>
            {PAY_TABLE.map(({ hand: hName, mult, desc }) => {
              const active = phase === 'result' && result?.handName === hName;
              return (
                <div key={hName} className={`pay-row ${active ? 'pay-active' : ''}`}>
                  <div className="pay-left">
                    <span className="pay-name">{hName}</span>
                    <span className="pay-desc">{desc}</span>
                  </div>
                  <span className="pay-mult">{mult}x</span>
                </div>
              );
            })}
          </aside>
        </div>

        {/* ── Controls ── */}
        <div className="vp-controls">
          <div className="bet-block">
            <label>BET</label>
            <div className="bet-row">
              <button onClick={() => setBet(b => Math.max(1, b - 1))} disabled={!canChangeBet}>−</button>
              <input
                type="number"
                value={bet}
                min="1"
                onChange={e => setBet(Number(e.target.value))}
                disabled={!canChangeBet}
              />
              <button onClick={() => setBet(b => b + 1)} disabled={!canChangeBet}>+</button>
            </div>
            <div className="qb-row">
              {QUICK_BETS.map(v => (
                <button
                  key={v}
                  className={`qb ${bet === v ? 'qb-on' : ''}`}
                  onClick={() => setBet(v)}
                  disabled={!canChangeBet}
                >${v}</button>
              ))}
            </div>
          </div>

          <div className="action-block">
            {(phase === 'idle' || phase === 'result') && (
              <button className="vp-btn vp-btn-deal" onClick={deal} disabled={loading}>
                {loading ? 'Dealing…' : phase === 'result' ? 'Deal Again' : 'Deal'}
              </button>
            )}
            {phase === 'dealt' && (
              <button className="vp-btn vp-btn-draw" onClick={draw} disabled={loading}>
                Draw
              </button>
            )}
            {phase === 'drawing' && (
              <button className="vp-btn vp-btn-draw" disabled>Drawing…</button>
            )}
          </div>
        </div>

        {error && <div className="vp-error">⚠ {error}</div>}

        {/* ── How to play ── */}
        <div className="vp-help-section">
          <button className="vp-help-toggle" onClick={() => setShowHelp(s => !s)}>
            {showHelp ? '▲ Hide' : '▼ How to Play'}
          </button>
          {showHelp && (
            <div className="vp-help-body">
              <div className="help-steps">
                <div className="help-step">
                  <span className="step-num">1</span>
                  <div>
                    <strong>Set your bet</strong> and click <em>Deal</em>. The bet is deducted immediately and you receive 5 cards.
                  </div>
                </div>
                <div className="help-step">
                  <span className="step-num">2</span>
                  <div>
                    <strong>Click cards to HOLD</strong> them. Held cards are kept — unselected cards are discarded and replaced when you draw.
                    Hold nothing to replace all 5, or hold all 5 to keep your hand.
                  </div>
                </div>
                <div className="help-step">
                  <span className="step-num">3</span>
                  <div>
                    Click <em>Draw</em>. New cards replace your discards. Your final hand is evaluated against the pay table.
                  </div>
                </div>
                <div className="help-step">
                  <span className="step-num">4</span>
                  <div>
                    <strong>Minimum winning hand: Jacks or Better</strong> — a pair where both cards are J, Q, K, or A.
                    Lower pairs (twos through tens) do not pay.
                  </div>
                </div>
              </div>
              <div className="help-tips">
                <strong>Quick strategy:</strong>
                <ul>
                  <li>Always hold a winning hand (pair of Jacks or better, two pair, etc.)</li>
                  <li>Hold 4 cards to a Royal Flush over any made hand except Straight Flush / Four of a Kind</li>
                  <li>Hold any pair over 4 to a flush or straight (unless it's 4 to a Royal Flush)</li>
                  <li>If you have nothing, hold 3 to a Royal Flush, then 4 to a straight/flush</li>
                </ul>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default VideoPoker;
