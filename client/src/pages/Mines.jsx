import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './Mines.css';

const Mines = () => {
    const { user, updateBalance } = useAuth();
    const [bet, setBet] = useState(10);
    const [bombs, setBombs] = useState(3);
    const [gameId, setGameId] = useState(null);
    const [revealed, setRevealed] = useState([]);
    const [bombIndices, setBombIndices] = useState([]);
    const [status, setStatus] = useState('IDLE'); // IDLE, ACTIVE, WON, BUST
    const [multiplier, setMultiplier] = useState(1.0);
    const [nextMult, setNextMult] = useState(null);
    const [shake, setShake] = useState(false);
    const [winMessage, setWinMessage] = useState(null);
    const [showOverlay, setShowOverlay] = useState(false);

    const triggerShake = () => {
        setShake(true);
        setTimeout(() => setShake(false), 400);
    };

    const startLevel = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.post('http://localhost:3000/api/games/mines/start', 
                { betAmount: Number(bet), bombCount: Number(bombs) },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setGameId(res.data.gameId);
            setRevealed([]);
            setBombIndices([]);
            setStatus('ACTIVE');
            setMultiplier(1.0);
            setNextMult(null);
            setWinMessage(null);
            setShowOverlay(false);
            updateBalance(res.data.newBalance);
        } catch (err) {
            alert(err.response?.data?.error || 'Failed to start game');
        }
    };

    const handleTileClick = async (idx) => {
        if (status !== 'ACTIVE' || revealed.includes(idx)) return;

        try {
            const token = localStorage.getItem('token');
            const res = await axios.post('http://localhost:3000/api/games/mines/flip', 
                { gameId, tileIndex: idx },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            if (res.data.status === 'BUST') {
                setRevealed([...revealed, idx]);
                setBombIndices(res.data.bombs);
                setStatus('BUST');
                setShowOverlay(true);
                triggerShake();
            } else {
                setRevealed(res.data.revealed);
                setMultiplier(res.data.multiplier);
                setNextMult(res.data.nextMultiplier);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleCashout = async () => {
        if (status !== 'ACTIVE' || revealed.length === 0) return;

        try {
            const token = localStorage.getItem('token');
            const res = await axios.post('http://localhost:3000/api/games/mines/cashout', 
                { gameId },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setStatus('WON');
            setWinMessage(`+$${res.data.winAmount}`);
            setBombIndices(res.data.bombs);
            setShowOverlay(true);
            updateBalance(res.data.newBalance);
            setTimeout(() => setWinMessage(null), 3000);
        } catch (err) {
            console.error(err);
        }
    };

    return (
        <div className={`mines-container ${shake ? 'shake' : ''}`}>
            <div className="crt-scanlines"></div>
            
            <div className="mines-content">
                <div className="mines-grid">
                    {[...Array(25)].map((_, i) => {
                        const isRevealed = revealed.includes(i);
                        const isBomb = bombIndices.includes(i);
                        const isSafe = isRevealed && !isBomb;
                        const isBustReveal = status === 'BUST' && isBomb;
                        const isEndReveal = (status === 'WON' || status === 'BUST') && isBomb && !revealed.includes(i);

                        return (
                            <div 
                                key={i} 
                                className={`mines-tile ${isSafe ? 'revealed-safe' : ''} ${isBustReveal ? 'revealed-bomb' : ''} ${isEndReveal ? 'hidden-bomb' : ''}`}
                                onClick={() => handleTileClick(i)}
                            >
                                {isSafe && '💎'}
                                {isBustReveal && '💣'}
                                {isEndReveal && '💣'}
                            </div>
                        );
                    })}
                </div>

                <div className="mines-side-info">
                    <h3>GAME RULES</h3>
                    <ul>
                        <li>Pick squares to find gems (💎).</li>
                        <li>Each gem increases the multiplier.</li>
                        <li>Touch a bomb (💣) and it's GAME OVER.</li>
                        <li>You MUST cash out to bank your profit!</li>
                    </ul>
                    
                    <div style={{ marginTop: '30px', opacity: 0.6 }}>
                        <p>Current Risk: {bombs} Mines</p>
                        <p>Potential Win: ${(bet * (nextMult || multiplier)).toFixed(2)}</p>
                    </div>
                </div>
            </div>

            {/* Balatro Style Bottom Dashboard */}
            <div className="mines-balatro-dashboard">
                <div className="stat-group">
                    <span className="stat-label">Current Balance</span>
                    <span className="stat-value">${user?.balance?.toFixed(2)}</span>
                </div>

                <div className="stat-group">
                    <span className="stat-label">Multiplier</span>
                    <span className="stat-value">{multiplier.toFixed(2)}x</span>
                </div>

                <div className="dashboard-input-section">
                    <span className="stat-label">Bet Amount</span>
                    <input 
                        type="number" 
                        className="mines-input-balatro" 
                        value={bet} 
                        disabled={status === 'ACTIVE'}
                        onChange={(e) => setBet(e.target.value)}
                    />
                </div>

                <div className="dashboard-input-section">
                    <span className="stat-label">Mines ({bombs})</span>
                    <input 
                        type="range" 
                        min="1" 
                        max="24" 
                        className="mines-slider-balatro"
                        value={bombs}
                        disabled={status === 'ACTIVE'}
                        onChange={(e) => setBombs(e.target.value)}
                    />
                </div>

                {status === 'ACTIVE' ? (
                    <button 
                        className="mines-btn-balatro cashout-btn-balatro" 
                        onClick={handleCashout}
                        disabled={revealed.length === 0}
                    >
                        CASHOUT ${(bet * multiplier).toFixed(2)}
                    </button>
                ) : (
                    <button className="mines-btn-balatro bet-btn-balatro" onClick={startLevel}>
                        PLACE BET
                    </button>
                )}
            </div>

            {/* Overlays */}
            {showOverlay && status === 'BUST' && (
                <div className="game-overlay bust-overlay">
                    <div className="overlay-card">
                        <h2 className="shake-text">KABOOM!</h2>
                        <p>The mine was triggered. Better luck next time.</p>
                        <button className="mines-btn-balatro bet-btn-balatro" onClick={() => setShowOverlay(false)}>
                            CONTINUE
                        </button>
                    </div>
                </div>
            )}

            {showOverlay && status === 'WON' && (
                <div className="game-overlay win-overlay">
                    <div className="overlay-card">
                        <h2>PROFIT!</h2>
                        <p>You cashed out successfully.</p>
                        <div className="overlay-win-val">${(bet * multiplier).toFixed(2)}</div>
                        <button className="mines-btn-balatro bet-btn-balatro" onClick={() => setShowOverlay(false)}>
                            CONTINUE
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Mines;
