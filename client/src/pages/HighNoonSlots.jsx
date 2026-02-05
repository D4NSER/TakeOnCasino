import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './HighNoonSlots.css';

// --- Custom SVGs ---
const SvgSheriff = () => (
    <svg viewBox="0 0 100 100" className="west-svg wild">
        <path d="M50 5 L65 35 L95 35 L70 55 L80 85 L50 65 L20 85 L30 55 L5 35 L35 35 Z" fill="#cda434" stroke="#5c3a21" strokeWidth="3" />
        <circle cx="50" cy="50" r="10" fill="#5c3a21" />
        <text x="50" y="85" fontSize="10" textAnchor="middle" fill="#5c3a21" fontFamily="serif" fontWeight="bold">SHERIFF</text>
    </svg>
);

const SvgWanted = () => (
    <svg viewBox="0 0 100 100" className="west-svg scatter">
        <rect x="20" y="10" width="60" height="80" fill="#e3c099" stroke="#3e2723" strokeWidth="2" />
        <text x="50" y="30" fontSize="12" textAnchor="middle" fill="#3e2723" fontFamily="serif" fontWeight="bold">WANTED</text>
        <path d="M35 40 L65 40 L65 70 L35 70 Z" fill="#3e2723" opacity="0.8" />
        <text x="50" y="85" fontSize="10" textAnchor="middle" fill="#800000" fontFamily="serif" fontWeight="bold">$5000</text>
    </svg>
);

const SvgRevolver = () => (
    <svg viewBox="0 0 100 100" className="west-svg high">
        <path d="M10 60 L30 60 L35 40 L80 40 L80 55 L35 55 L30 75 L10 75 Z" fill="#333" stroke="#000" strokeWidth="2" />
        <rect x="40" y="35" width="30" height="10" fill="#555" />
        <circle cx="25" cy="50" r="2" fill="#888" />
    </svg>
);

const SvgDynamite = () => (
    <svg viewBox="0 0 100 100" className="west-svg mid">
        <rect x="30" y="20" width="10" height="60" fill="#b00" rx="2" />
        <rect x="45" y="20" width="10" height="60" fill="#b00" rx="2" />
        <rect x="60" y="20" width="10" height="60" fill="#b00" rx="2" />
        <path d="M35 20 L50 10 L65 20" stroke="#fff" fill="none" strokeWidth="2" />
        <path d="M50 10 L50 0" stroke="#fff" fill="none" strokeWidth="2" strokeDasharray="2,2"/>
        <circle cx="50" cy="0" r="2" fill="#ff0" className="fuse-spark" />
    </svg>
);

const SvgHat = () => (
    <svg viewBox="0 0 100 100" className="west-svg mid">
        <path d="M20 60 Q50 90 80 60 L90 60 L90 70 L10 70 L10 60 Z" fill="#3e2723" />
        <path d="M30 60 L30 30 Q50 10 70 30 L70 60 Z" fill="#5d4037" />
        <rect x="30" y="55" width="40" height="5" fill="#000" />
    </svg>
);

const SvgWhiskey = () => (
    <svg viewBox="0 0 100 100" className="west-svg mid">
        <path d="M30 90 L30 40 L40 20 L60 20 L70 40 L70 90 Z" fill="#cda434" stroke="#5c3a21" strokeWidth="2" opacity="0.8" />
        <rect x="42" y="50" width="16" height="20" fill="#e3c099" />
        <text x="50" y="65" fontSize="8" textAnchor="middle" fill="#3e2723">XXX</text>
    </svg>
);

const SvgBoot = () => (
    <svg viewBox="0 0 100 100" className="west-svg mid">
        <path d="M30 20 L60 20 L60 70 L80 70 Q90 70 90 90 L30 90 Z" fill="#3e2723" stroke="#000" strokeWidth="2" />
        <path d="M60 70 L80 70" stroke="#cda434" strokeWidth="3" strokeDasharray="4,2" />
    </svg>
);

const SvgHorse = () => (
    <svg viewBox="0 0 100 100" className="west-svg high">
        <path d="M30 80 L30 50 Q30 20 60 20 L70 30 Q50 30 50 50 L60 80 Z" fill="#5d4037" stroke="#000" strokeWidth="2" />
        <circle cx="55" cy="35" r="3" fill="#fff" />
        <circle cx="55" cy="35" r="1" fill="#000" />
        <path d="M60 20 L65 10 L70 20 Z" fill="#5d4037" />
    </svg>
);

const SvgArthur = () => (
    <svg viewBox="0 0 100 100" className="west-svg high">
        {/* Silhouette style for Dead Eye look */}
        <circle cx="50" cy="40" r="20" fill="#000" />
        <path d="M20 70 Q50 100 80 70 L90 70 L90 80 L10 80 L10 70 Z" fill="#000" /> {/* Hat Brim */}
        <path d="M30 70 L30 40 Q50 20 70 40 L70 70 Z" fill="#000" /> {/* Hat Top */}
        <rect x="30" y="80" width="40" height="20" fill="#333" /> {/* Bandana */}
    </svg>
);

const TextSymbol = ({ text, color }) => (
    <svg viewBox="0 0 100 100" className="west-svg low">
        <text x="50" y="65" fontSize="60" textAnchor="middle" fill={color} fontFamily="'Rye', serif" stroke="#000" strokeWidth="2">{text}</text>
    </svg>
);

const HighNoonSlots = () => {
    const { user, updateBalance } = useAuth();
    const [bet, setBet] = useState(10);
    const [grid, setGrid] = useState(Array(5).fill(Array(3).fill('?')));
    const [spinning, setSpinning] = useState(false);
    const [lastWin, setLastWin] = useState(null);
    const [winLines, setWinLines] = useState([]);
    const [msg, setMsg] = useState('PLACE YOUR BET, PARTNER.');
    const [freeSpins, setFreeSpins] = useState(0);
    const [bonusPot, setBonusPot] = useState(0);
    
    const freeSpinsRef = useRef(0);

    const renderSymbol = (sym) => {
        switch(sym) {
            case 'SHERIFF': return <SvgSheriff />;
            case 'WANTED': return <SvgWanted />;
            case 'ARTHUR': return <SvgArthur />;
            case 'HORSE': return <SvgHorse />;
            case 'REVOLVER': return <SvgRevolver />;
            case 'DYNAMITE': return <SvgDynamite />;
            case 'HAT': return <SvgHat />;
            case 'WHISKEY': return <SvgWhiskey />;
            case 'BOOT': return <SvgBoot />;
            case 'K': return <TextSymbol text="K" color="#ffd700" />;
            case 'A': return <TextSymbol text="A" color="#ff4500" />;
            default: return <span className="west-sym low">{sym}</span>;
        }
    };

    const spin = async (isAuto = false) => {
        if ((spinning && !isAuto) || (user.balance < bet && !isAuto && freeSpins === 0)) return;
        
        setSpinning(true);
        if (!isAuto) {
            setLastWin(null);
            setWinLines([]);
            setBonusPot(0);
            setMsg('SPINNING...');
        } else {
            setMsg(`DUEL BONUS: ${freeSpins} SHOTS LEFT...`);
        }

        try {
            const token = localStorage.getItem('token');
            const interval = setInterval(() => {
                setGrid(g => g.map(r => r.map(() => ['Q', 'K', 'A', 'REVOLVER', 'HORSE', 'DYNAMITE'][Math.floor(Math.random()*6)])));
            }, 80);

            const res = await axios.post('http://localhost:3000/api/games/highnoonslots/spin', 
                { betAmount: freeSpins > 0 ? 0 : Number(bet) },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            setTimeout(async () => {
                clearInterval(interval);
                setGrid(res.data.grid);
                updateBalance(res.data.newBalance);
                
                const win = res.data.totalWin;
                const newFreeSpins = res.data.freeSpins || 0;

                if (freeSpins > 0 || isAuto) {
                    setBonusPot(p => p + win);
                    setMsg(`HIT! BONUS POT: $${(bonusPot + win).toFixed(2)}`);
                } else if (win > 0) {
                    setLastWin(win);
                    setMsg(`WINNER! $${win.toFixed(2)}`);
                } else {
                    setMsg('MISSED.');
                }

                setWinLines(res.data.winningLines);

                if (newFreeSpins > 0) {
                    setFreeSpins(f => f + newFreeSpins);
                    freeSpinsRef.current += newFreeSpins;
                    setMsg(`DUEL TRIGGERED! ${newFreeSpins} FREE SPINS!`);
                    setTimeout(() => spin(true), 1500); 
                } else if (freeSpins > 1) {
                    setFreeSpins(f => f - 1);
                    freeSpinsRef.current -= 1;
                    setTimeout(() => spin(true), 1500); 
                } else if (freeSpins === 1) {
                    setFreeSpins(0);
                    freeSpinsRef.current = 0;
                    setMsg(`DUEL OVER. TOTAL BOUNTY: $${(bonusPot + win).toFixed(2)}`);
                    setLastWin(bonusPot + win);
                    setSpinning(false);
                } else {
                    setSpinning(false);
                }

            }, 1000);

        } catch (err) {
            console.error(err);
            setSpinning(false);
            setMsg('JAMMED.');
        }
    };

    return (
        <div className="saloon-container">
            {/* Dead Eye Overlay Effect */}
            <div className={`deadeye-overlay ${freeSpins > 0 ? 'active' : ''}`}></div>

            <div className="wood-frame">
                <div className="saloon-header">
                    <h1>HIGH NOON SLOTS</h1>
                    <div className="bounty-board">
                        <span>BAL: ${user?.balance?.toFixed(2)}</span>
                        <span>BET: ${bet}</span>
                    </div>
                </div>

                <div className="revolver-grid">
                    {grid.map((reel, i) => (
                        <div key={i} className="chamber-column">
                            {reel.map((sym, j) => (
                                <div key={j} className={`chamber-cell ${spinning ? 'spinning' : ''} ${winLines.find(l => l.symbol === sym) ? 'bullet-hit' : ''}`}>
                                    {renderSymbol(sym)}
                                </div>
                            ))}
                        </div>
                    ))}
                </div>

                <div className="control-bar">
                    <div className="msg-display">{msg}</div>
                    
                    <div className="action-row">
                        <div className="bet-adjust">
                            <button onClick={() => setBet(Math.max(1, bet-1))} disabled={spinning || freeSpins > 0}>-</button>
                            <input 
                                type="number" 
                                value={bet} 
                                onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
                                disabled={spinning || freeSpins > 0}
                            />
                            <button onClick={() => setBet(bet+1)} disabled={spinning || freeSpins > 0}>+</button>
                        </div>
                        
                        <button className="fire-btn" onClick={() => spin(false)} disabled={spinning || freeSpins > 0}>
                            {freeSpins > 0 ? 'DUELING...' : 'FIRE'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default HighNoonSlots;
