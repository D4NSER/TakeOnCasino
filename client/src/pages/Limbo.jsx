import React, { useState, useEffect, useRef } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import './Limbo.css';

const Limbo = () => {
    const { user, updateBalance } = useAuth();
    const [bet, setBet] = useState(10);
    const [targetMultiplier, setTargetMultiplier] = useState(2.0);
    const [result, setResult] = useState(null);
    const [won, setWon] = useState(null);
    const [lastWin, setLastWin] = useState(null);
    const [shake, setShake] = useState(false);
    const [rolling, setRolling] = useState(false);
    const [displayNumber, setDisplayNumber] = useState(null);
    const [history, setHistory] = useState([]);
    const rollIntervalRef = useRef(null);
    const revealIntervalRef = useRef(null);
    const revealTimeoutRef = useRef(null);

    // Calculate win chance based on target multiplier
    const winChance = Math.min(99, Math.floor((0.99 / targetMultiplier) * 100));

    const play = async () => {
        if (rolling) return;
        const wager = Number(bet);
        const target = Number(targetMultiplier);
        if (!wager || wager <= 0) return;
        if (user.balance < wager) return;
        if (target < 1.01) return;

        setRolling(true);
        setResult(null);
        setWon(null);
        setLastWin(null);

        // Start the rolling animation - random numbers flying by
        let counter = 0;
        rollIntervalRef.current = setInterval(() => {
            const randomNum = (Math.random() * 100 + 1).toFixed(2);
            setDisplayNumber(randomNum);
            counter++;
            
            // Speed up then slow down effect
            if (counter > 20) {
                clearInterval(rollIntervalRef.current);
            }
        }, 50);

        try {
            const res = await api.post('/games/limbo', { betAmount: Number(bet), targetMultiplier: Number(targetMultiplier) });

            // Wait for animation, then reveal
            revealTimeoutRef.current = setTimeout(() => {
                clearInterval(rollIntervalRef.current);

                // Slow reveal animation
                const finalResult = res.data.result;
                let stepCount = 0;
                revealIntervalRef.current = setInterval(() => {
                    stepCount++;
                    if (stepCount < 10) {
                        setDisplayNumber((Math.random() * finalResult * 1.5 + 0.5).toFixed(2));
                    } else {
                        clearInterval(revealIntervalRef.current);
                        revealIntervalRef.current = null;
                        setDisplayNumber(finalResult.toFixed(2));
                        setResult(finalResult);
                        setWon(res.data.won);
                        
                        // Add to history
                        setHistory(prev => [{
                            result: finalResult,
                            won: res.data.won,
                            target: targetMultiplier
                        }, ...prev.slice(0, 9)]);
                        
                        if (res.data.won) {
                            setLastWin(res.data.win);
                            setShake(true);
                            setTimeout(() => setShake(false), 500);
                        }
                        
                        updateBalance(res.data.newBalance);
                        setRolling(false);
                    }
                }, 80);
            }, 1200);

        } catch (err) {
            console.error(err);
            clearInterval(rollIntervalRef.current);
            setRolling(false);
        }
    };

    useEffect(() => {
        return () => {
            if (rollIntervalRef.current) clearInterval(rollIntervalRef.current);
            if (revealIntervalRef.current) clearInterval(revealIntervalRef.current);
            if (revealTimeoutRef.current) clearTimeout(revealTimeoutRef.current);
        };
    }, []);

    const quickBet = (mult) => {
        setTargetMultiplier(mult);
        setResult(null);
        setWon(null);
    };

    const getResultClass = () => {
        if (rolling) return 'rolling';
        if (won === true) return 'win';
        if (won === false) return 'lose';
        return '';
    };

    return (
        <div className={`limbo-container ${shake ? 'shake' : ''}`}>
            <div className="crt-scanlines"></div>

            {/* Game Explanation */}
            <div className="limbo-header">
                <h1>LIMBO</h1>
                <p className="limbo-subtitle">Set your target. Beat the roll. Win big.</p>
            </div>

            <div className="limbo-content">
                {/* Main Display */}
                <div className={`limbo-display ${getResultClass()}`}>
                    <div className="limbo-target-line">
                        <span className="target-label-inline">TARGET</span>
                        <span className="target-value">{targetMultiplier.toFixed(2)}x</span>
                    </div>
                    
                    <div className={`limbo-result-number ${getResultClass()}`}>
                        {displayNumber !== null ? (
                            <span>{displayNumber}x</span>
                        ) : (
                            <span className="waiting">??.??x</span>
                        )}
                    </div>

                    {result && !rolling && (
                        <div className={`limbo-verdict ${won ? 'win' : 'lose'}`}>
                            {won ? (
                                <>
                                    <span className="verdict-icon">🎉</span>
                                    <span>YOU WIN!</span>
                                </>
                            ) : (
                                <>
                                    <span className="verdict-icon">💥</span>
                                    <span>BUST!</span>
                                </>
                            )}
                        </div>
                    )}

                    {/* Progress bar showing result vs target */}
                    {result && !rolling && (
                        <div className="result-bar-container">
                            <div className="result-bar" style={{ 
                                width: `${Math.min(100, (result / targetMultiplier) * 100)}%`,
                                background: won ? 'linear-gradient(90deg, #22c55e, #4ade80)' : 'linear-gradient(90deg, #ef4444, #f87171)'
                            }}></div>
                            <div className="target-marker" style={{ left: '100%' }}>
                                <span>Target</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Controls */}
                <div className="limbo-controls">
                    <div className="target-control">
                        <label>Target Multiplier</label>
                        <div className="target-input-group">
                            <button className="adjust-btn" onClick={() => setTargetMultiplier(m => Math.max(1.01, Math.round((m - 0.1) * 100) / 100))}>-</button>
                            <input 
                                type="number"
                                className="target-input"
                                value={targetMultiplier}
                                onChange={(e) => setTargetMultiplier(Math.max(1.01, Number(e.target.value)))}
                                step="0.1"
                                min="1.01"
                            />
                            <button className="adjust-btn" onClick={() => setTargetMultiplier(m => Math.round((m + 0.1) * 100) / 100)}>+</button>
                        </div>
                    </div>

                    <div className="win-chance-display">
                        <div className="chance-circle" style={{ 
                            background: `conic-gradient(#f97316 0% ${winChance}%, #333 ${winChance}% 100%)`
                        }}>
                            <div className="chance-inner">
                                <span className="chance-number">{winChance}</span>
                                <span className="chance-percent">%</span>
                            </div>
                        </div>
                        <span className="chance-label">Win Chance</span>
                    </div>

                    <div className="payout-display">
                        <span className="payout-label">Potential Win</span>
                        <span className="payout-value">${(bet * targetMultiplier).toFixed(2)}</span>
                    </div>
                </div>

                {/* Quick Picks */}
                <div className="quick-picks">
                    {[1.5, 2, 3, 5, 10, 50, 100].map(mult => (
                        <button 
                            key={mult}
                            onClick={() => quickBet(mult)}
                            className={targetMultiplier === mult ? 'active' : ''}
                        >
                            {mult}x
                        </button>
                    ))}
                </div>

                {/* History */}
                {history.length > 0 && (
                    <div className="limbo-history">
                        <span className="history-label">Recent:</span>
                        {history.map((h, i) => (
                            <span key={i} className={`history-item ${h.won ? 'win' : 'lose'}`}>
                                {h.result.toFixed(2)}x
                            </span>
                        ))}
                    </div>
                )}
            </div>

            {/* Dashboard */}
            <div className="limbo-dashboard">
                <div className="stat-group">
                    <span className="stat-label">Balance</span>
                    <span className="stat-value">${user?.balance?.toFixed(2)}</span>
                </div>

                <div className="dashboard-input-section">
                    <span className="stat-label">Bet Amount</span>
                    <div className="bet-input-group">
                        <button onClick={() => setBet(b => Math.max(1, b / 2))}>½</button>
                        <input 
                            type="number" 
                            className="limbo-input" 
                            value={bet} 
                            onChange={(e) => setBet(Number(e.target.value))}
                        />
                        <button onClick={() => setBet(b => b * 2)}>2x</button>
                    </div>
                </div>

                <button className={`limbo-btn ${rolling ? 'rolling' : ''}`} onClick={play} disabled={rolling}>
                    {rolling ? (
                        <>
                            <span className="roll-dots">●●●</span>
                            ROLLING
                        </>
                    ) : 'ROLL'}
                </button>
            </div>

            {lastWin > 0 && (
                <div className="limbo-win-display">
                    <span className="win-prefix">+</span>
                    <span className="win-amount">${lastWin.toFixed(2)}</span>
                </div>
            )}
        </div>
    );
};

export default Limbo;
