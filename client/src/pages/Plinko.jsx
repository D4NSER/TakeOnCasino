import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './Plinko.css';

const Plinko = () => {
    const { user, updateBalance } = useAuth();
    const [bet, setBet] = useState(10);
    const [rows, setRows] = useState(12);
    const [risk, setRisk] = useState('medium');
    const [ballCount, setBallCount] = useState(1);
    const [dropping, setDropping] = useState(false);
    const [shake, setShake] = useState(false);
    const [lastWin, setLastWin] = useState(null);
    
    const canvasRef = useRef(null);
    const ballsRef = useRef([]);
    const frameRef = useRef();
    const isLooping = useRef(false);

    // Multiplier tables
    const multiplierTable = {
        8: {
            low: [5.6, 2.1, 1.1, 1.0, 0.5, 1.0, 1.1, 2.1, 5.6],
            medium: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
            high: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29]
        },
        12: {
            low: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
            medium: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
            high: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170]
        },
        16: {
            low: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
            medium: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110],
            high: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000]
        }
    };

    // Fixed layout constants - scaled for better visibility
    const WIDTH = 700;
    const PADDING = 60; // Horizontal padding on each side
    const PLAY_WIDTH = WIDTH - PADDING * 2; // Actual play area
    const ROW_HEIGHT = 35;
    const START_Y = 40;
    const PIN_RADIUS = 5;
    const BALL_RADIUS = 8;

    // Pre-calculate all pin positions within the padded play area
    const getPins = () => {
        const pins = [];
        const numSlots = rows + 1;
        const slotWidth = PLAY_WIDTH / numSlots;
        
        for (let r = 0; r < rows; r++) {
            const pinsInRow = r + 3;
            const rowY = START_Y + r * ROW_HEIGHT;
            // Center the pins in the padded area
            const totalPinWidth = (pinsInRow - 1) * slotWidth;
            const startX = PADDING + (PLAY_WIDTH - totalPinWidth) / 2;
            
            for (let p = 0; p < pinsInRow; p++) {
                pins.push({
                    x: startX + p * slotWidth,
                    y: rowY,
                    row: r,
                    index: p
                });
            }
        }
        return pins;
    };

    const dropBall = async () => {
        if (user.balance < bet) return;
        setDropping(true);
        updateBalance(user.balance - bet);

        try {
            const token = localStorage.getItem('token');
            const res = await axios.post('http://localhost:3000/api/games/plinko', 
                { betAmount: Number(bet), rows, risk, ballCount },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            const { results } = res.data;

            results.forEach((result, index) => {
                setTimeout(() => {
                    const newBall = {
                        x: WIDTH / 2 + (Math.random() - 0.5) * 4,
                        y: 20,
                        vx: 0,
                        vy: 0,
                        path: result.path,
                        currentRow: 0,
                        radius: BALL_RADIUS,
                        color: '#ef4444',
                        win: result.win,
                        hitPins: new Set()
                    };
                    ballsRef.current.push(newBall);
                    if (!isLooping.current) {
                        isLooping.current = true;
                        frameRef.current = requestAnimationFrame(update);
                    }
                }, index * 150);
            });

        } catch (err) {
            console.error(err);
            setDropping(false);
            updateBalance(prev => prev + bet);
        }
    };

    const update = () => {
        const canvas = canvasRef.current;
        if (!canvas) {
            isLooping.current = false;
            return;
        }
        const ctx = canvas.getContext('2d');
        const height = canvas.height;
        const pins = getPins();

        ctx.clearRect(0, 0, WIDTH, height);

        // Draw all pins
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.shadowBlur = 6;
        ctx.shadowColor = '#fff';
        
        for (const pin of pins) {
            ctx.beginPath();
            ctx.arc(pin.x, pin.y, PIN_RADIUS, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.shadowBlur = 0;

        // Physics constants
        const gravity = 0.3;
        const bounce = 0.7;
        const friction = 0.99;

        // Update balls
        ballsRef.current = ballsRef.current.filter(ball => {
            // Apply gravity
            ball.vy += gravity;
            
            // Apply friction
            ball.vx *= friction;
            
            // Limit velocity to prevent tunneling
            const maxSpeed = 8;
            if (ball.vy > maxSpeed) ball.vy = maxSpeed;
            if (ball.vx > maxSpeed) ball.vx = maxSpeed;
            if (ball.vx < -maxSpeed) ball.vx = -maxSpeed;
            
            // Update position
            ball.x += ball.vx;
            ball.y += ball.vy;

            // Wall collision
            if (ball.x < PADDING + ball.radius) {
                ball.x = PADDING + ball.radius;
                ball.vx = Math.abs(ball.vx) * 0.5;
            }
            if (ball.x > WIDTH - PADDING - ball.radius) {
                ball.x = WIDTH - PADDING - ball.radius;
                ball.vx = -Math.abs(ball.vx) * 0.5;
            }

            // Check collision with EVERY pin (no row filtering)
            for (const pin of pins) {
                const pinKey = `${pin.row}-${pin.index}`;
                if (ball.hitPins.has(pinKey)) continue; // Already hit this pin
                
                const dx = ball.x - pin.x;
                const dy = ball.y - pin.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const minDist = ball.radius + PIN_RADIUS;
                
                if (dist < minDist) {
                    // Collision detected!
                    ball.hitPins.add(pinKey);
                    
                    // Get the path direction for this row
                    const step = ball.path[pin.row] !== undefined ? ball.path[pin.row] : (dx > 0 ? 1 : 0);
                    
                    // Normalize collision vector
                    const nx = dx / dist || 0;
                    const ny = dy / dist || -1;
                    
                    // Push ball out of pin
                    ball.x = pin.x + nx * (minDist + 1);
                    ball.y = pin.y + ny * (minDist + 1);
                    
                    // Reflect velocity off the pin surface
                    const dotProduct = ball.vx * nx + ball.vy * ny;
                    ball.vx = (ball.vx - 2 * dotProduct * nx) * bounce;
                    ball.vy = (ball.vy - 2 * dotProduct * ny) * bounce;
                    
                    // Add directional bias based on path
                    const bias = (step === 0 ? -1 : 1) * 2;
                    ball.vx += bias;
                    
                    // Ensure ball bounces upward slightly
                    if (ball.vy > 0) ball.vy = -Math.abs(ball.vy) * 0.3;
                }
            }

            // Draw ball
            ctx.shadowBlur = 10;
            ctx.shadowColor = ball.color;
            ctx.fillStyle = ball.color;
            ctx.beginPath();
            ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.shadowBlur = 0;

            // Check if landed
            if (ball.y >= height - 25) {
                if (ball.win > 0) {
                    updateBalance(prev => Number((prev + ball.win).toFixed(2)));
                    setLastWin(ball.win);
                    setShake(true);
                    setTimeout(() => setShake(false), 400);
                    setTimeout(() => setLastWin(null), 3000);
                }
                return false;
            }
            return true;
        });

        if (ballsRef.current.length > 0) {
            frameRef.current = requestAnimationFrame(update);
        } else {
            isLooping.current = false;
            setDropping(false);
        }
    };

    // Draw initial pins
    useEffect(() => {
        const canvas = canvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            const pins = getPins();
            
            ctx.clearRect(0, 0, WIDTH, canvas.height);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.shadowBlur = 6;
            ctx.shadowColor = '#fff';
            
            for (const pin of pins) {
                ctx.beginPath();
                ctx.arc(pin.x, pin.y, PIN_RADIUS, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.shadowBlur = 0;
        }
        return () => cancelAnimationFrame(frameRef.current);
    }, [rows]);

    const activeMultipliers = multiplierTable[rows][risk];
    const canvasHeight = START_Y + rows * ROW_HEIGHT + 70; // Extra space at bottom

    return (
        <div className={`plinko-container ${shake ? 'shake' : ''}`}>
            <div className="crt-scanlines"></div>

            <div className="plinko-content">
                <div className="plinko-board" style={{ width: WIDTH + 8 }}>
                    <canvas 
                        ref={canvasRef} 
                        width={WIDTH} 
                        height={canvasHeight}
                        className="plinko-canvas"
                    />
                    <div className="multiplier-row" style={{ paddingLeft: PADDING, paddingRight: PADDING }}>
                        {activeMultipliers.map((m, i) => {
                            let color = '#3b82f6';
                            if (m >= 10) color = '#ef4444';
                            else if (m >= 2) color = '#fbbf24';
                            else if (m < 1) color = '#4b5563';

                            return (
                                <div key={i} className="plinko-multiplier" style={{ backgroundColor: color }}>
                                    {m}x
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            <div className="plinko-balatro-dashboard">
                <div className="stat-group">
                    <span className="stat-label">Balance</span>
                    <span className="stat-value">${user?.balance?.toFixed(2)}</span>
                </div>

                <div className="dashboard-input-section">
                    <span className="stat-label">Bet</span>
                    <input type="number" className="plinko-input-balatro" value={bet} onChange={(e) => setBet(Number(e.target.value))} />
                </div>

                <div className="dashboard-input-section">
                    <span className="stat-label">Balls</span>
                    <select className="plinko-select-balatro" value={ballCount} onChange={(e) => setBallCount(Number(e.target.value))}>
                        <option value={1}>1</option>
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                    </select>
                </div>

                <div className="dashboard-input-section">
                    <span className="stat-label">Rows</span>
                    <select className="plinko-select-balatro" value={rows} onChange={(e) => setRows(Number(e.target.value))}>
                        <option value={8}>8</option>
                        <option value={12}>12</option>
                        <option value={16}>16</option>
                    </select>
                </div>

                <div className="dashboard-input-section">
                    <span className="stat-label">Risk</span>
                    <select className="plinko-select-balatro" value={risk} onChange={(e) => setRisk(e.target.value)}>
                        <option value="low">Low</option>
                        <option value="medium">Med</option>
                        <option value="high">High</option>
                    </select>
                </div>

                <button className="plinko-btn-balatro" onClick={dropBall} disabled={dropping}>DROP</button>
            </div>

            {lastWin > 0 && (
                <div className="plinko-win-display">
                    +${lastWin.toFixed(2)}
                </div>
            )}
        </div>
    );
};

export default Plinko;
