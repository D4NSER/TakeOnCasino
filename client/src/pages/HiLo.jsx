import React, { useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import './HiLo.css';

const CARD_NAMES = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const HiLo = () => {
    const { user, updateBalance } = useAuth();
    const [bet, setBet] = useState(10);
    const [gameState, setGameState] = useState('idle'); // idle, playing, bust, cashed
    const [currentCard, setCurrentCard] = useState(null);
    const [multiplier, setMultiplier] = useState(1.0);
    const [potentialWin, setPotentialWin] = useState(0);
    const [history, setHistory] = useState([]);
    const [lastWin, setLastWin] = useState(null);
    const [loading, setLoading] = useState(false);
    const [shake, setShake] = useState(false);
    const [drawnCard, setDrawnCard] = useState(null);

    const startGame = async () => {
        if (loading || (user?.balance ?? 0) < bet) return;
        setLoading(true);

        try {
            const res = await api.post('/games/hilo/start', { betAmount: Number(bet) });

            updateBalance(res.data.newBalance);
            setCurrentCard(res.data.currentCard);
            setMultiplier(res.data.multiplier);
            setPotentialWin(res.data.potentialWin);
            setHistory([res.data.currentCard]);
            setGameState('playing');
            setDrawnCard(null);
            setLastWin(null);

        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const guess = async (direction) => {
        if (gameState !== 'playing' || loading) return;
        setLoading(true);

        try {
            const res = await api.post('/games/hilo/guess', { guess: direction });

            setDrawnCard(res.data.currentCard || res.data.drawnCard);

            if (res.data.correct) {
                setCurrentCard(res.data.currentCard);
                setMultiplier(res.data.multiplier);
                setPotentialWin(res.data.potentialWin);
                setHistory(res.data.history);
            } else {
                setGameState('bust');
                setShake(true);
                setTimeout(() => setShake(false), 400);
            }

        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const cashout = async () => {
        if (gameState !== 'playing' || loading) return;
        setLoading(true);

        try {
            const res = await api.post('/games/hilo/cashout', {});

            updateBalance(res.data.newBalance);
            setLastWin(res.data.win);
            setGameState('cashed');
            setShake(true);
            setTimeout(() => setShake(false), 400);

        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const resetGame = () => {
        setGameState('idle');
        setCurrentCard(null);
        setMultiplier(1.0);
        setPotentialWin(0);
        setHistory([]);
        setDrawnCard(null);
    };

    // Calculate probabilities
    const higherChance = currentCard ? Math.round(((13 - currentCard) / 13) * 100) : 50;
    const lowerChance = currentCard ? Math.round(((currentCard - 1) / 13) * 100) : 50;

    return (
        <div className={`hilo-container ${shake ? 'shake' : ''}`}>
            <div className="crt-scanlines"></div>

            <div className="hilo-content">
                <div className="hilo-cards">
                    {/* History cards */}
                    <div className="card-history">
                        {history.slice(0, -1).map((card, i) => (
                            <div key={i} className="history-card">
                                {CARD_NAMES[card]}
                            </div>
                        ))}
                    </div>

                    {/* Current card */}
                    <div className="current-card-area">
                        {currentCard && (
                            <div className="current-card">
                                <span className="card-value">{CARD_NAMES[currentCard]}</span>
                            </div>
                        )}

                        {drawnCard && gameState === 'bust' && (
                            <div className="drawn-card bust">
                                <span className="card-value">{CARD_NAMES[drawnCard]}</span>
                            </div>
                        )}
                    </div>
                </div>

                {gameState === 'playing' && (
                    <div className="hilo-actions">
                        <button className="hilo-guess-btn higher" onClick={() => guess('higher')} disabled={loading}>
                            HIGHER
                            <span className="chance">{higherChance}%</span>
                        </button>
                        <button className="hilo-guess-btn lower" onClick={() => guess('lower')} disabled={loading}>
                            LOWER
                            <span className="chance">{lowerChance}%</span>
                        </button>
                    </div>
                )}

                {gameState === 'playing' && (
                    <div className="hilo-stats">
                        <div className="multiplier-display">
                            Multiplier: <span>{multiplier.toFixed(2)}x</span>
                        </div>
                        <div className="potential-win">
                            Potential Win: <span>${potentialWin.toFixed(2)}</span>
                        </div>
                    </div>
                )}

                {gameState === 'bust' && (
                    <div className="hilo-outcome bust">
                        <div className="outcome-text">BUST!</div>
                        <button className="play-again-btn" onClick={resetGame}>Play Again</button>
                    </div>
                )}

                {gameState === 'cashed' && (
                    <div className="hilo-outcome win">
                        <div className="outcome-text">CASHED OUT!</div>
                        <div className="win-amount">+${lastWin?.toFixed(2)}</div>
                        <button className="play-again-btn" onClick={resetGame}>Play Again</button>
                    </div>
                )}
            </div>

            <div className="hilo-dashboard">
                <div className="stat-group">
                    <span className="stat-label">Balance</span>
                    <span className="stat-value">${user?.balance?.toFixed(2)}</span>
                </div>

                <div className="dashboard-input-section">
                    <span className="stat-label">Bet</span>
                    <input 
                        type="number" 
                        className="hilo-input" 
                        value={bet} 
                        onChange={(e) => setBet(Number(e.target.value))}
                        disabled={gameState === 'playing'}
                    />
                </div>

                {gameState === 'idle' || gameState === 'bust' || gameState === 'cashed' ? (
                    <button className="hilo-btn start" onClick={startGame}>
                        DEAL
                    </button>
                ) : (
                    <button className="hilo-btn cashout" onClick={cashout} disabled={loading}>
                        CASH OUT<br/>${potentialWin.toFixed(2)}
                    </button>
                )}
            </div>

            {lastWin > 0 && (
                <div className="hilo-win-display">
                    +${lastWin.toFixed(2)}
                </div>
            )}
        </div>
    );
};

export default HiLo;
