import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './Crash.css';

const Crash = () => {
    const { user, updateBalance } = useAuth();
    const [bet, setBet] = useState(10);
    const [autoCashout, setAutoCashout] = useState(2.0);
    const [gameState, setGameState] = useState('idle'); // idle, running, crashed, cashed
    const [multiplier, setMultiplier] = useState(1.0);
    const [crashPoint, setCrashPoint] = useState(null);
    const [lastWin, setLastWin] = useState(null);
    const [shake, setShake] = useState(false);
    const [history, setHistory] = useState([]);
    
    const canvasRef = useRef(null);
    const animationRef = useRef(null);
    const startTimeRef = useRef(null);
    const crashPointRef = useRef(null);
    const hasAutoCashedRef = useRef(false);
    const betRef = useRef(bet);
    const multiplierRef = useRef(1.0);
    
    // Starfield and Particle properties
    const starsRef = useRef([]);
    const particlesRef = useRef([]);

    useEffect(() => {
        betRef.current = bet;
    }, [bet]);

    // Initialize stars
    useEffect(() => {
        const stars = [];
        for (let i = 0; i < 100; i++) {
            stars.push({
                x: Math.random() * 700,
                y: Math.random() * 300,
                size: Math.random() * 2,
                speed: Math.random() * 0.5 + 0.1
            });
        }
        starsRef.current = stars;
    }, []);

    const startGame = async () => {
        if (gameState === 'running') return;
        if (user.balance < bet) return;

        setMultiplier(1.0);
        multiplierRef.current = 1.0;
        setCrashPoint(null);
        setLastWin(null);
        particlesRef.current = [];

        try {
            const token = localStorage.getItem('token');
            const res = await axios.post('http://localhost:3000/api/games/crash/start', 
                { betAmount: Number(betRef.current) },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            updateBalance(res.data.newBalance);
            crashPointRef.current = res.data.crashPoint;
            hasAutoCashedRef.current = false;
            setGameState('running');
            startTimeRef.current = Date.now();
            
            animate();

        } catch (err) {
            console.error(err);
            setGameState('idle');
        }
    };

    const cashout = async () => {
        if (gameState !== 'running') return;
        if (hasAutoCashedRef.current) return;
        hasAutoCashedRef.current = true;

        cancelAnimationFrame(animationRef.current);
        
        const currentMult = multiplierRef.current;
        
        try {
            const token = localStorage.getItem('token');
            const res = await axios.post('http://localhost:3000/api/games/crash/cashout', 
                { multiplier: currentMult },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            updateBalance(res.data.newBalance);
            setLastWin(res.data.win);
            setShake(true);
            setTimeout(() => setShake(false), 500);
            setCrashPoint(res.data.crashPoint);
            setGameState('cashed');

            setHistory(prev => [{
                point: res.data.crashPoint,
                cashed: true,
                at: currentMult
            }, ...prev.slice(0, 9)]);

        } catch (err) {
            console.error(err);
        }
    };

    const animate = () => {
        const elapsed = (Date.now() - startTimeRef.current) / 1000;
        const newMult = Math.floor(Math.exp(0.06 * elapsed) * 100) / 100;
        
        setMultiplier(newMult);
        multiplierRef.current = newMult;

        // Check if we hit the crash point
        if (newMult >= crashPointRef.current) {
            const finalPoint = crashPointRef.current;
            setMultiplier(finalPoint);
            multiplierRef.current = finalPoint;
            setCrashPoint(finalPoint);
            setGameState('crashed');
            setShake(true);
            setTimeout(() => setShake(false), 800);
            
            setHistory(prev => [{
                point: finalPoint,
                cashed: false
            }, ...prev.slice(0, 9)]);
            
            drawFrame(elapsed, finalPoint);
            drawExplosion();
            return;
        }

        // Check auto-cashout
        if (autoCashout > 1 && newMult >= autoCashout && !hasAutoCashedRef.current) {
            cashout();
            return;
        }

        drawFrame(elapsed, newMult);
        animationRef.current = requestAnimationFrame(animate);
    };

    const drawFrame = (elapsed, currentMult) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;

        ctx.fillStyle = '#050a05';
        ctx.fillRect(0, 0, width, height);

        const starSpeedMult = Math.min(10, 1 + currentMult * 0.5);
        starsRef.current.forEach(star => {
            star.x -= star.speed * starSpeedMult;
            if (star.x < 0) {
                star.x = width;
                star.y = Math.random() * height;
            }
            ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + Math.random() * 0.7})`;
            ctx.fillRect(star.x, star.y, star.size, star.size);
        });

        if (gameState === 'running') {
            const scaleX = width / 15;
            const scaleY = 60;
            const rocketX = elapsed * scaleX;
            const rocketYPos = height - 20 - (Math.log(currentMult) * scaleY);
            
            for (let i = 0; i < 3; i++) {
                particlesRef.current.push({
                    x: rocketX - 5,
                    y: rocketYPos + 5,
                    vx: -Math.random() * 2 - 1,
                    vy: (Math.random() - 0.5) * 2,
                    life: 1.0,
                    size: Math.random() * 4 + 2,
                    color: Math.random() > 0.5 ? '#fbbf24' : '#ef4444'
                });
            }
        }

        particlesRef.current = particlesRef.current.filter(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.05;
            if (p.life > 0) {
                ctx.fillStyle = p.color;
                ctx.globalAlpha = p.life;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
                return true;
            }
            return false;
        });
        ctx.globalAlpha = 1.0;

        ctx.strokeStyle = 'rgba(34, 197, 94, 0.05)';
        ctx.lineWidth = 1;
        for (let y = 0; y < height; y += 40) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
        }
        for (let x = 0; x < width; x += 40) {
            const gridX = (x - (elapsed * 50) % 40);
            ctx.beginPath(); ctx.moveTo(gridX, 0); ctx.lineTo(gridX, height); ctx.stroke();
        }

        const gradient = ctx.createLinearGradient(0, height, width, 0);
        gradient.addColorStop(0, '#22c55e');
        gradient.addColorStop(0.5, '#4ade80');
        gradient.addColorStop(1, '#86efac');
        
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        
        const scaleX = width / 15;
        const scaleY = 60;

        for (let t = 0; t <= elapsed; t += 0.02) {
            const mult = Math.exp(0.06 * t);
            const x = t * scaleX;
            const y = height - 20 - (Math.log(mult) * scaleY);
            if (t === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();

        const rocketX = elapsed * scaleX;
        const rocketYPos = height - 20 - (Math.log(currentMult) * scaleY);
        
        const wobble = Math.sin(Date.now() * 0.02) * 3;
        ctx.font = '35px sans-serif';
        ctx.save();
        ctx.translate(rocketX, rocketYPos + 5 + wobble);
        ctx.rotate(-Math.PI / 8); 
        ctx.fillText('🚀', -20, 15);
        ctx.restore();
    };

    const drawExplosion = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;

        ctx.fillStyle = 'rgba(239, 68, 68, 0.8)';
        ctx.fillRect(0, 0, width, height);

        for (let i = 0; i < 30; i++) {
            const x = width / 2 + (Math.random() - 0.5) * 200;
            const y = height / 2 + (Math.random() - 0.5) * 200;
            const size = Math.random() * 50 + 20;
            ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#ef4444';
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.font = '100px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('💥', width / 2, height / 2 + 30);
    };

    useEffect(() => {
        const canvas = canvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#0a1a0a';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        
        return () => {
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
        };
    }, []);

    const getMultiplierColor = () => {
        if (gameState === 'crashed') return '#ef4444';
        if (gameState === 'cashed') return '#22c55e';
        if (multiplier >= 100) return '#ff00ff';
        if (multiplier >= 10) return '#fbbf24';
        if (multiplier >= 5) return '#f97316';
        if (multiplier >= 2) return '#22c55e';
        return '#fff';
    };

    const isPlaying = gameState === 'running';

    return (
        <div className={`crash-container ${shake ? 'shake' : ''}`}>
            <div className="crt-scanlines"></div>

            <div className="crash-header">
                <h1>CRASH</h1>
                <p className="crash-subtitle">Hold your breath. Cash out. Survive. 🚀</p>
            </div>

            <div className="crash-content">
                <div className={`crash-display ${gameState}`}>
                    <canvas 
                        ref={canvasRef} 
                        width={700} 
                        height={300}
                        className="crash-canvas"
                    />
                    
                    <div className={`crash-multiplier ${gameState}`} style={{ color: getMultiplierColor() }}>
                        <span className="mult-value">{multiplier.toFixed(2)}x</span>
                        {multiplier >= 10 && gameState === 'running' && (
                            <div className="critical-warning">CRITICAL!</div>
                        )}
                        {gameState === 'crashed' && <div className="crash-label">CRASHED!</div>}
                        {gameState === 'cashed' && <div className="cash-label">SUCCESS!</div>}
                    </div>

                    {gameState === 'running' && (
                        <div className="potential-win-live">
                            WIN: ${(bet * multiplier).toFixed(2)}
                        </div>
                    )}
                </div>

                {history.length > 0 && (
                    <div className="crash-history">
                        <span className="history-label">RECENT FLIGHTS:</span>
                        {history.map((h, i) => (
                            <span 
                                key={i} 
                                className={`history-item ${h.point >= 10 ? 'legendary' : h.point >= 2 ? 'high' : 'low'}`}
                            >
                                {h.point.toFixed(2)}x
                            </span>
                        ))}
                    </div>
                )}
            </div>

            <div className="crash-dashboard">
                <div className="stat-group">
                    <span className="stat-label">Balance</span>
                    <span className="stat-value">${user?.balance?.toFixed(2)}</span>
                </div>

                <div className="dashboard-input-section">
                    <span className="stat-label">Bet Amount</span>
                    <div className="bet-input-group">
                        <button onClick={() => setBet(b => Math.max(1, Math.floor(b / 2)))} disabled={isPlaying}>½</button>
                        <input 
                            type="number" 
                            className="crash-input" 
                            value={bet} 
                            onChange={(e) => setBet(Number(e.target.value))}
                            disabled={isPlaying}
                        />
                        <button onClick={() => setBet(b => b * 2)} disabled={isPlaying}>2x</button>
                    </div>
                </div>

                <div className="dashboard-input-section">
                    <span className="stat-label">Auto Cashout</span>
                    <div className="auto-cashout-group">
                        <input 
                            type="number" 
                            className="crash-input" 
                            value={autoCashout} 
                            onChange={(e) => setAutoCashout(Math.round(Number(e.target.value) * 100) / 100)}
                            step="0.1"
                            min="1.01"
                            disabled={isPlaying}
                        />
                        <span className="auto-label">x</span>
                    </div>
                </div>

                {!isPlaying ? (
                    <button className="crash-btn start" onClick={startGame}>
                        🚀 BET
                    </button>
                ) : gameState === 'running' ? (
                    <button className="crash-btn cashout" onClick={cashout}>
                        <span className="btn-text">CASH OUT</span>
                        <span className="btn-amount">${(bet * multiplier).toFixed(2)}</span>
                    </button>
                ) : (
                    <button className="crash-btn waiting" disabled>
                        <span>LAUNCHING...</span>
                    </button>
                )}
            </div>

            {lastWin > 0 && (
                <div className="crash-win-display">
                    +${lastWin.toFixed(2)}
                </div>
            )}
        </div>
    );
};

export default Crash;
