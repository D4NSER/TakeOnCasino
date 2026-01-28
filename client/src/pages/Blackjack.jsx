import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './Blackjack.css';

const Card = ({ card, index, hidden }) => {
    // Generate a slight random rotation for "messy" deck feel
    const randomRot = (index * 739) % 5 - 2.5; // Pseudo-random based on index
    
    if (hidden) {
        return (
            <div 
                className="card-wrapper card-enter" 
                style={{ 
                    zIndex: index, 
                    animationDelay: `${index * 0.15}s`, // Slightly faster deal
                    '--rot': `${randomRot}deg`
                }}
            >
                <div className="card-back">ROYALE</div>
            </div>
        );
    }

    const isRed = card.suit === 'H' || card.suit === 'D';
    const suitSymbol = { H: '♥', D: '♦', C: '♣', S: '♠' }[card.suit];

    return (
        <div 
            className="card-wrapper card-enter" 
            style={{ 
                zIndex: index, 
                animationDelay: `${index * 0.15}s`,
                '--rot': `${randomRot}deg`
            }}
        >
            <div className={`playing-card ${isRed ? 'red' : 'black'}`}>
                <div className="card-value">{card.value}</div>
                <div className="card-suit-big">{suitSymbol}</div>
                <div className="card-value" style={{ alignSelf: 'flex-end', transform: 'rotate(180deg)' }}>{card.value}</div>
            </div>
        </div>
    );
};

const Blackjack = () => {
    const { user, updateBalance } = useAuth();
    const [bet, setBet] = useState(25);
    const [gameId, setGameId] = useState(null);
    const [playerHand, setPlayerHand] = useState([]);
    const [dealerHand, setDealerHand] = useState([]);
    const [status, setStatus] = useState('IDLE');
    const [outcome, setOutcome] = useState(null);
    const [loading, setLoading] = useState(false);
    
    // JUICE STATE
    const [shake, setShake] = useState(null); // 'light' | 'heavy' | null

    const triggerShake = (intensity = 'light') => {
        setShake(intensity);
        setTimeout(() => setShake(null), intensity === 'heavy' ? 600 : 400);
    };

    const deal = async () => {
        if (loading || bet > user.balance) return;
        setLoading(true);
        setStatus('ACTIVE');
        setOutcome(null);
        setPlayerHand([]);
        setDealerHand([]);
        triggerShake('light'); // Shake on deal start

        try {
            const token = localStorage.getItem('token');
            const res = await axios.post('http://localhost:3000/api/games/blackjack/deal', { betAmount: bet }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            
            const data = res.data;
            setGameId(data.gameId);
            setPlayerHand(data.playerHand);
            setDealerHand(data.dealerHand);
            updateBalance(data.newBalance);
            
            if (data.status !== 'ACTIVE') {
                endGame(data);
            }
        } catch (err) {
            console.error(err);
            setStatus('IDLE');
        } finally {
            setLoading(false);
        }
    };

    const action = async (type) => {
        if (loading) return;
        setLoading(true);
        // Only shake on hit/double, not stand (stand is passive)
        if (type === 'hit' || type === 'double') triggerShake('light');

        try {
            const token = localStorage.getItem('token');
            const res = await axios.post('http://localhost:3000/api/games/blackjack/action', { gameId, action: type }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const data = res.data;
            setPlayerHand(data.playerHand);
            setDealerHand(data.dealerHand);
            if (data.newBalance !== undefined) updateBalance(data.newBalance);

            if (data.status !== 'ACTIVE') {
                endGame(data);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const endGame = (data) => {
        setStatus('ENDED');
        let msg = '';
        
        // More dramatic outcomes
        switch (data.status) {
            case 'PLAYER_WIN': msg = 'VICTORY'; break;
            case 'DEALER_WIN': msg = 'DEFEAT'; break;
            case 'PUSH': msg = 'DRAW'; break;
            default: msg = 'GAME OVER';
        }
        setOutcome(msg);
        triggerShake('heavy'); // HEAVY shake on end
    };


    // Calculate score helper
    const calculateScore = (hand) => {
        if (!hand) return 0;
        let score = 0;
        let aces = 0;
        for (const card of hand) {
            if (!card.value || card.value === '?') return 0;
            if (['J', 'Q', 'K'].includes(card.value)) score += 10;
            else if (card.value === 'A') { score += 11; aces += 1; }
            else score += parseInt(card.value);
        }
        while (score > 21 && aces > 0) {
            score -= 10;
            aces -= 1;
        }
        return score;
    };

    return (
        <div className={`blackjack-page ${shake === 'heavy' ? 'shake-screen-heavy' : (shake === 'light' ? 'shake-screen' : '')}`}>
            {/* CRT Overlay Effect */}
            <div className="crt-overlay"></div>

            <div className="blackjack-table">
                
                {/* Visual Deck Stack */}
                <div className="deck-stack"></div>

                {/* Dealer Area */}
                <div className="dealer-section">
                    <div className="score-display">
                        DEALER: {calculateScore(dealerHand) || '?'}
                    </div>
                    <div className="hand-container">
                        {dealerHand.map((card, i) => (
                            <Card key={i} index={i} card={card} hidden={card.value === '?'} />
                        ))}
                    </div>
                </div>

                {/* Outcome Floating Text */}
                {outcome && (
                    <div className="outcome-text">
                        {outcome}
                        <div style={{ fontSize: '2rem', color: '#fff', textShadow: 'none', marginTop: '10px' }}>
                            {status === 'PLAYER_WIN' ? `+$${bet * (outcome === 'VICTORY' ? 1 : 1.5)}` : ''}
                        </div>
                    </div>
                )}

                {/* Player Area */}
                <div className="player-section">
                     <div className="hand-container">
                        {playerHand.map((card, i) => (
                            <Card key={i} index={i} card={card} />
                        ))}
                    </div>
                    <div className="score-display">
                        SCORE: {calculateScore(playerHand)}
                    </div>
                </div>
            </div>

            {/* Controls */}
            <div className="blackjack-dashboard">
                {status === 'IDLE' || status === 'ENDED' ? (
                   <>
                        <div className="bet-control">
                             <div style={{ color: '#888', fontSize: '1rem' }}>BET</div>
                             <div style={{ fontSize: '1.5rem', color: '#fbbf24' }}>${bet}</div>
                             <div style={{ display: 'flex', gap: '5px' }}>
                                 <button onClick={() => setBet(Math.max(10, bet-10))} style={{ cursor: 'pointer' }}>-</button>
                                 <button onClick={() => setBet(bet+10)} style={{ cursor: 'pointer' }}>+</button>
                             </div>
                        </div>
                        <button className="game-btn btn-deal" onClick={deal} disabled={loading}>
                            {loading ? '...' : 'DEAL HAND'}
                        </button>
                   </>
                ) : (
                    <>
                        <button className="game-btn btn-hit" onClick={() => action('hit')}>HIT</button>
                        <button className="game-btn btn-stand" onClick={() => action('stand')}>STAND</button>
                        {playerHand.length === 2 && (
                            <button className="game-btn btn-double" onClick={() => action('double')}>DBL</button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default Blackjack;
