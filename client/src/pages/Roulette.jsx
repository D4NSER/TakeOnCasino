import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import RouletteWheel from '../components/RouletteWheel';
import RouletteTable from '../components/RouletteTable';
import './Roulette.css';

const Roulette = () => {
    const { user, updateBalance } = useAuth();
    const [bets, setBets] = useState([]); 
    const [chipValue, setChipValue] = useState(10);
    const [result, setResult] = useState(null);
    const [spinning, setSpinning] = useState(false);
    const [lastWin, setLastWin] = useState(0);

    // JUICE STATE
    const [shake, setShake] = useState(null); 

    const triggerShake = (intensity = 'light') => {
        setShake(intensity);
        setTimeout(() => setShake(null), intensity === 'heavy' ? 600 : 400);
    };

    // Calculate Total Bet
    const totalBet = bets.reduce((sum, b) => sum + b.amount, 0);

    const handleBet = (type, value) => {
        if (spinning) return;
        if (user.balance < totalBet + chipValue) {
             triggerShake('light'); // Error shake?
             return;
        }
        
        triggerShake('light'); // Small shake on bet placement
        
        setBets(prev => {
            const existing = prev.find(b => b.type === type && b.value === value);
            if (existing) {
                return prev.map(b => b === existing ? { ...b, amount: b.amount + chipValue } : b);
            }
            return [...prev, { type, value, amount: chipValue }];
        });
    };

    const clearBets = () => {
        if (spinning) return;
        setBets([]);
    };

    const undoLastBet = () => {
        if (spinning) return;
        setBets(prev => prev.slice(0, -1));
    };

    const spin = async () => {
        if (spinning || bets.length === 0) return;
        
        // Auto-scroll to wheel
        window.scrollTo({ top: 0, behavior: 'smooth' });

        setSpinning(true);
        setResult(null);
        triggerShake('light');

        try {
            const token = localStorage.getItem('token');
            const res = await axios.post('http://localhost:3000/api/games/roulette', { 
                bets
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            // Start animation with result
            // Note: We need to pass the result to the Wheel component to stop at the right number
            // For now, we simulate animation delay then show result
            
            const data = res.data;
            
            // Wait for visual spin (RouletteWheel handles its own internal timer usually, 
            // but here we control the "Reveal")
            // Assuming RouletteWheel takes 'resultNumber' property and animates to it.
            
            // We set result immediately so wheel knows where to go, 
            // but we delay the "Outcome" modal
            setResult(data);
            
            setTimeout(() => {
                setSpinning(false);
                updateBalance(data.newBalance);
                
                if (data.totalWinAmount > 0) {
                    setLastWin(data.totalWinAmount);
                    triggerShake('heavy');
                }
                setBets([]);
            }, 4000); // 4 seconds spin

        } catch (error) {
            setSpinning(false);
            console.error(error);
        }
    };

    return (
        <div className={`roulette-page ${shake === 'heavy' ? 'shake-screen-heavy' : (shake === 'light' ? 'shake-screen' : '')}`}>
            <div className="crt-overlay"></div>

            <div className="retro-header" style={{ textAlign: 'center' }}>
                <h1>RETRO ROULETTE</h1>
            </div>

            <div className="table-area">
                {/* Wheel */}
                <div style={{ transform: 'scale(0.8)', marginBottom: '-20px' }}>
                    <RouletteWheel 
                        spinning={spinning} 
                        resultNumber={result ? result.resultNumber : null} 
                        // onSpinComplete handled by timeout for tighter control
                    />
                </div>

                {/* Table */}
                <div style={{ filter: spinning ? 'brightness(0.7)' : 'none', transition: 'filter 0.5s' }}>
                    <RouletteTable onBet={handleBet} bets={bets} />
                </div>
            </div>

            {/* Result Modal */}
            {!spinning && result && (
                <div className="result-toast">
                    <div className="result-title">{result.totalWinAmount > 0 ? 'WINNER!' : 'NO LUCK'}</div>
                    <div className="result-val">
                        {result.resultNumber} <span style={{ color: result.resultColor }}>{result.resultColor.toUpperCase()}</span>
                    </div>
                    {result.totalWinAmount > 0 && <div className="result-sub">Won ${result.totalWinAmount}</div>}
                    <button 
                        className="spin-btn-large" 
                        style={{ fontSize: '1.5rem', padding: '5px 20px', marginTop: '10px' }}
                        onClick={() => setResult(null)}
                    >
                        CONTINUE
                    </button>
                </div>
            )}

            {/* Dashboard */}
            <div className="control-dashboard">
                
                {/* Left: Money */}
                <div className="stat-box">
                    <span className="stat-label">CASH</span>
                    <span className="stat-value">${user?.balance?.toLocaleString()}</span>
                </div>

                {/* Chips */}
                <div className="stat-box">
                    <span className="stat-label">CHIP</span>
                    <div className="chip-selector">
                        {[1, 5, 10, 25, 50, 100].map(val => (
                            <div 
                                key={val}
                                className={`retro-chip ${chipValue === val ? 'selected' : ''}`}
                                style={{ background: idxToChipColor(val), color: val >= 25 ? '#fff' : '#000' }}
                                onClick={() => setChipValue(val)}
                            >
                                {val}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Actions */}
                <button className="spin-btn-large" onClick={spin} disabled={spinning || totalBet === 0}>
                    {spinning ? '...' : 'SPIN'}
                </button>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <button 
                        className="retro-chip" 
                        style={{ borderRadius: '8px', width: 'auto', padding: '0 15px', background: '#555', color: '#fff' }}
                        onClick={undoLastBet}
                        disabled={spinning}
                    >
                        UNDO
                    </button>
                    <button 
                        className="retro-chip" 
                        style={{ borderRadius: '8px', width: 'auto', padding: '0 15px', background: '#ef4444', color: '#fff' }}
                        onClick={clearBets}
                        disabled={spinning}
                    >
                        CLEAR
                    </button>
                </div>

                {/* Bet Info */}
                <div className="stat-box">
                    <span className="stat-label">BET</span>
                    <span className="stat-value" style={{ color: '#fbbf24' }}>${totalBet}</span>
                </div>

            </div>

        </div>
    );
};

const idxToChipColor = (val) => {
    if (val === 1) return '#ffffff'; 
    if (val === 5) return '#ef4444'; 
    if (val === 10) return '#3b82f6'; 
    if (val === 25) return '#10b981'; 
    if (val === 50) return '#f59e0b'; 
    if (val === 100) return '#000'; 
    return 'gold';
};

export default Roulette;
