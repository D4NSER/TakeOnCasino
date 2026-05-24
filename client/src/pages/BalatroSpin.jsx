import React, { useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import './BalatroSpin.css';

const BalatroSpin = () => {
    const { user, updateBalance } = useAuth();
    const [grid, setGrid] = useState(Array(6).fill(Array(6).fill('?')));
    const [jokers, setJokers] = useState([]);
    const [bet, setBet] = useState(10);
    const [spinning, setSpinning] = useState(false);
    const [winData, setWinData] = useState(null);
    const [shake, setShake] = useState('');
    const [error, setError] = useState('');

    // Auto Spin States
    const [autoSpinLeft, setAutoSpinLeft] = useState(0);
    const [showAutoModal, setShowAutoModal] = useState(false);
    const [autoConfig, setAutoConfig] = useState({
        count: 50,
        stopLoss_balance: 0
    });

    // Auto Spin Effect
    React.useEffect(() => {
        let timer;
        if (autoSpinLeft > 0 && !spinning) {
            timer = setTimeout(() => {
                spin();
            }, 1000); 
        }
        return () => clearTimeout(timer);
    }, [autoSpinLeft, spinning]);

    const startAutoSpin = () => {
        setAutoSpinLeft(autoConfig.count);
        setShowAutoModal(false);
    };

    const cancelAutoSpin = () => {
        setAutoSpinLeft(0);
    };

    const spin = async () => {
        if (spinning) return;
        const wager = Number(bet);
        if (!wager || wager <= 0) {
            setError('Enter a bet greater than 0');
            return;
        }
        if (user.balance < wager) {
            setAutoSpinLeft(0);
            setError('Insufficient balance');
            return;
        }
        setError('');

        // Auto Spin Stop Checks
        if (autoSpinLeft > 0 && autoConfig.stopLoss_balance > 0 && user.balance <= autoConfig.stopLoss_balance) {
            setAutoSpinLeft(0);
            return;
        }

        setSpinning(true);
        setWinData(null);
        setJokers([]);
        setShake('shake-light');
        setTimeout(() => setShake(''), 400);

        // Consume Auto Spin
        if (autoSpinLeft > 0) {
            setAutoSpinLeft(prev => prev - 1);
        }

        // Visual "Rolling" Effect
        const interval = setInterval(() => {
            setGrid(prev => prev.map(row => row.map(() => ['♠','♣','♥','♦','J','Q','K','A','🃏'][Math.floor(Math.random()*9)])));
        }, 100);

        try {
            const res = await api.post('/games/balatro-spin', { betAmount: wager });

            const data = res.data;
            
            setTimeout(() => {
                clearInterval(interval);
                setGrid(data.grid);
                setJokers(data.jokers);
                setWinData(data);
                setSpinning(false);
                updateBalance(data.newBalance);

                if (data.totalWin > 0) {
                    setShake('shake-heavy');
                    setTimeout(() => setShake(''), 600);
                } else if (data.consolation) {
                    setShake('shake-light');
                    setTimeout(() => setShake(''), 400);
                }

            }, 1000); // 1s spin time

        } catch (error) {
            clearInterval(interval);
            setSpinning(false);
            setAutoSpinLeft(0);
            console.error(error);
        }
    };

    const isWinner = (r, c) => {
        if (!winData || !winData.winningClusters) return false;
        // Check if cell [r, c] is in any winning cluster
        for (const cluster of winData.winningClusters) {
            if (cluster.cells) {
                for (const [cr, cc] of cluster.cells) {
                    if (cr === r && cc === c) return true;
                }
            }
        }
        return false;
    };

    const getCellClass = (val, r, c) => {
        let cls = 'grid-cell ';
        if (['♥','♦'].includes(val)) cls += 'red';
        else cls += 'black';
        
        if (val === '🃏') cls += ' joker';
        if (isWinner(r, c)) cls += ' winner';
        
        return cls;
    };

    return (
        <div className={`balatro-page ${shake}`}>
            <div className="crt-scanlines"></div>
            
            {/* Auto Modal */}
            {showAutoModal && (
                <div className="modal-backdrop">
                    <div className="retro-modal">
                        <h2>AUTO SPIN CONFIG</h2>
                        <div className="config-row">
                            <label>SPINS:</label>
                            <input 
                                type="number" 
                                value={autoConfig.count}
                                onChange={e => setAutoConfig({...autoConfig, count: Number(e.target.value)})}
                                min="1" max="1000"
                            />
                        </div>
                        <div className="config-row">
                            <label>STOP IF BALANCE LESS THAN:</label>
                            <input 
                                type="number" 
                                value={autoConfig.stopLoss_balance}
                                onChange={e => setAutoConfig({...autoConfig, stopLoss_balance: Number(e.target.value)})}
                                placeholder="0 (No Limit)"
                            />
                        </div>
                        <div className="modal-actions">
                            <button className="btn-cancel" onClick={() => setShowAutoModal(false)}>CANCEL</button>
                            <button className="btn-confirm" onClick={startAutoSpin}>START</button>
                        </div>
                    </div>
                </div>
            )}

            <div className="retro-header" style={{ marginTop: '20px' }}>
                <h1 style={{ color: '#3b82f6', fontSize: '3rem', margin: 0 }}>BALATRO SPIN 6x6</h1>
            </div>
            {error && <div className="error-banner">⚠️ {error}</div>}

            <div className="balatro-container">
                {/* Left: Jokers */}
                <div className="joker-zone">
                    <h3 style={{color:'#fff', textAlign:'center'}}>ACTIVE POWERUPS</h3>
                    {jokers.length === 0 ? (
                        <div style={{ color: '#555', textAlign: 'center', marginTop: '50px' }}>
                            SPIN TO FIND JOKERS
                        </div>
                    ) : (
                        jokers.map((j, i) => (
                            <div key={i} className="joker-card active">
                                <div className="joker-name">{j.name}</div>
                                <div className="joker-desc">
                                    {j.effect === 'mult' && `x${j.value} Multiplier`}
                                    {j.effect === 'flat' && `+$${j.value} Bonus Cash`}
                                    {j.effect === 'wild_bonus' && `Wilds +50% Value`}
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Center: Grid */}
                <div className="spin-grid">
                    {grid.map((row, r) => (
                        row.map((cell, c) => (
                            <div key={`${r}-${c}`} className={getCellClass(cell, r, c)}>
                                {cell}
                            </div>
                        ))
                    ))}
                </div>

                {/* Right: Stats (Win Log) */}
                <div className="joker-zone">
                     <h3 style={{color:'#fff', textAlign:'center'}}>ROUND STATS</h3>
                     {winData ? (
                         <div style={{ background: winData.consolation ? '#fbbf24' : '#10b981', padding: '10px', borderRadius: '8px', color: '#000', animation: 'popIn 0.3s' }}>
                             <div style={{ fontSize: '2rem', fontWeight: 'bold' }}>${winData.totalWin.toFixed(2)}</div>
                             <div style={{ fontSize: '0.8rem' }}>{winData.consolation ? 'CONSOLATION' : 'TOTAL WIN'}</div>
                         </div>
                     ) : (
                         <div style={{ color: '#555', textAlign: 'center' }}>NO WINS</div>
                     )}
                     
                     {winData && winData.winningClusters && winData.winningClusters.map((c, i) => (
                         <div key={i} style={{ border: '1px solid #444', padding: '5px', borderRadius: '4px', fontSize: '0.9rem' }}>
                             {c.count}x {c.symbol} = ${c.win.toFixed(2)}
                         </div>
                     ))}
                </div>
            </div>
            
            {/* Rules Section */}
            <div className="rules-section">
                <h2>HOW TO PLAY</h2>
                <div className="rules-grid">
                    <div className="rule-block">
                        <h3>CLUSTER PAYS</h3>
                        <p>Match <strong>4 or more</strong> adjacent symbols horizontally or vertically to win.</p>
                        <p>Larger clusters = Bigger Payouts!</p>
                        <ul>
                            <li><strong>Joker (🃏)</strong>: Pays as a scatter anywhere on the grid.</li>
                            <li><strong>High Value</strong>: Aces, Kings, Queens, Jacks.</li>
                            <li><strong>Low Value</strong>: Hearts, Spades, Diamonds, Clubs.</li>
                        </ul>
                    </div>
                    <div className="rule-block">
                        <h3>JOKER POWERUPS</h3>
                        <p>Before every spin, you have a chance to find a rare Joker Powerup!</p>
                        <ul>
                            <li><span style={{color:'#fbbf24'}}>Multiplying Joker</span>: Multiplies your TOTAL win (e.g. x2).</li>
                            <li><span style={{color:'#10b981'}}>Bounty Joker</span>: Instantly awards cash bonus.</li>
                            <li><span style={{color:'#a78bfa'}}>Neon Joker</span>: Boosts payout of clusters.</li>
                        </ul>
                    </div>
                </div>
            </div>

            {/* Dashboard */}
            <div className="balatro-dashboard">
                <div className="stat-box">
                    <span className="stat-label">CASH</span>
                    <span className="stat-value">${user?.balance?.toLocaleString()}</span>
                </div>

                <div className="stat-box">
                    <span className="stat-label">BET</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                         <button onClick={() => setBet(Math.max(1, Number(((Number(bet)||0) - 1).toFixed(1))))} style={{fontSize:'1.5rem', background:'none', border:'none', color:'#fff', cursor:'pointer'}}>-</button>
                         <input 
                            type="number" 
                            value={bet} 
                            onChange={e => {
                                const val = e.target.value;
                                setBet(val === '' ? '' : Number(val));
                            }}
                            onBlur={() => { if(bet === '' || Number(bet) < 1) setBet(1); }}
                            style={{ width: '80px', fontSize: '1.5rem', background: 'transparent', border: 'none', color: '#fbbf24', textAlign: 'center', fontFamily: 'inherit' }}
                         />
                         <button onClick={() => setBet(Number(((Number(bet)||0) + 1).toFixed(1)))} style={{fontSize:'1.5rem', background:'none', border:'none', color:'#fff', cursor:'pointer'}}>+</button>
                    </div>
                </div>

                <button className="spin-btn-mega" onClick={spin} disabled={spinning && autoSpinLeft === 0}>
                    {autoSpinLeft > 0 ? `AUTO: ${autoSpinLeft}` : (spinning ? '...' : 'BALATRO SPIN')}
                </button>

                <div className="stat-box">
                    <button 
                        className={`auto-btn-balatro ${autoSpinLeft > 0 ? 'active' : ''}`}
                        onClick={() => autoSpinLeft > 0 ? cancelAutoSpin() : setShowAutoModal(true)}
                    >
                        {autoSpinLeft > 0 ? 'STOP' : 'AUTO'}
                    </button>
                    <span className="stat-label" style={{fontSize:'0.8rem', marginTop:'2px'}}>
                        {autoSpinLeft > 0 ? 'ACTIVE' : 'CONFIG'}
                    </span>
                </div>
            </div>
        </div>
    );
};

export default BalatroSpin;
