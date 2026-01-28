import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import SlotReel from '../components/SlotReel';
import './Slots.css';

const Slots = () => {
  const { user, updateBalance } = useAuth();
  const [resultSymbols, setResultSymbols] = useState(['🍒', '🍒', '🍒']);
  const [bet, setBet] = useState(10);
  const [spinning, setSpinning] = useState(false);
  
  // Auto Spin & New States
  const [autoSpinLeft, setAutoSpinLeft] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [floatingWin, setFloatingWin] = useState(null);
  
  // Auto Spin Configuration
  const [showAutoModal, setShowAutoModal] = useState(false);
  const [autoConfig, setAutoConfig] = useState({
      count: 50,
      stopLoss_balance: 0 // Stop if balance drops below this
  });

  // JUICE STATE
  const [shake, setShake] = useState(null); // 'light' | 'heavy' | null

  const triggerShake = (intensity = 'light') => {
      setShake(intensity);
      setTimeout(() => setShake(null), intensity === 'heavy' ? 600 : 400);
  };

  // Auto Spin Logic
  useEffect(() => {
    let timer;
    if (autoSpinLeft > 0 && !spinning) {
        timer = setTimeout(() => {
            spin();
        }, 1000); 
    }
    return () => clearTimeout(timer);
  }, [autoSpinLeft, spinning]);

  const spin = async () => {
    if (spinning) return;
    
    // Safety Checks
    if (user.balance < bet) {
        setAutoSpinLeft(0);
        return; 
    }
    
    // Auto Spin Stop Conditions
    if (autoSpinLeft > 0) {
        if (autoConfig.stopLoss_balance > 0 && user.balance <= autoConfig.stopLoss_balance) {
            setAutoSpinLeft(0);
            return;
        }
    }

    setSpinning(true);
    setFloatingWin(null);
    triggerShake('light'); // Shake on spin start

    // Consume auto spin
    if (autoSpinLeft > 0) {
        setAutoSpinLeft(prev => prev - 1);
    }

    try {
      const token = localStorage.getItem('token');
      const res = await axios.post('http://localhost:3000/api/games/slots', { betAmount: bet }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const serverResult = res.data.result;
      const win = res.data.winAmount;

      // 1. Wait for visual spin time (min 2s)
      setTimeout(() => {
          setResultSymbols(serverResult);
          setSpinning(false); 
          
          // 2. Resolve Result
          updateBalance(res.data.newBalance);
          
          if (win > 0) {
              setLastWin(win);
              setFloatingWin(win);
              triggerShake('heavy'); // Heavy shake on WIN
          }

      }, 2000); // 2 seconds spin time

    } catch (error) {
      setSpinning(false);
      setAutoSpinLeft(0);
      console.error(error);
    }
  };

  const startAutoSpin = () => {
      setAutoSpinLeft(autoConfig.count);
      setShowAutoModal(false);
      // Determine implicit stop loss if not set? No, let user decide.
  };

  const cancelAutoSpin = () => {
      setAutoSpinLeft(0);
  };

  return (
    <div className={`slots-page ${shake === 'heavy' ? 'shake-screen-heavy' : (shake === 'light' ? 'shake-screen' : '')}`}>
      {/* CRT Overlay */}
      <div className="crt-overlay"></div>

      {/* Auto Spin Config Modal */}
      {showAutoModal && (
          <div className="modal-backdrop">
              <div className="retro-modal">
                  <h2>AUTO SPIN CONFIG</h2>
                  
                  <div className="config-row">
                      <label>NUMBER OF SPINS</label>
                      <input 
                        type="number" 
                        value={autoConfig.count}
                        onChange={e => setAutoConfig({...autoConfig, count: Number(e.target.value)})}
                        min="1" max="1000"
                      />
                  </div>

                  <div className="config-row">
                      <label>STOP IF BALANCE LESS THAN</label>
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
      
      {/* Game Area - Centered Floating Machine */}
      <div className="game-area">
          <div className="slots-machine">
               <div className="machine-header">
                   <h1 className="machine-title">RETRO SLOTS</h1>
               </div>

               <div className="reels-row">
                    <SlotReel spinning={spinning} finalSymbol={resultSymbols[0]} stopDelay={0} />
                    <SlotReel spinning={spinning} finalSymbol={resultSymbols[1]} stopDelay={300} />
                    <SlotReel spinning={spinning} finalSymbol={resultSymbols[2]} stopDelay={600} />
               </div>

               {/* Floating Win Text */}
               {floatingWin && (
                   <div className="win-display-floating">
                       WIN ${floatingWin}!
                   </div>
               )}
          </div>
      </div>

      {/* Chunky Control Dashboard */}
      <div className="control-dashboard">
          
          {/* Balance */}
          <div className="stat-box">
              <span className="stat-label">CASH</span>
              <span className="stat-value">${user?.balance?.toLocaleString()}</span>
          </div>
          

          {/* Bet Controls (Editable) */}
          <div className="stat-box">
              <span className="stat-label">BET</span>
              <div className="bet-input-group">
                  <button className="adjust-btn" onClick={() => setBet(Math.max(0.5, Number(((Number(bet)||0) - 0.5).toFixed(1))))}>-</button>
                  <input 
                      type="number" 
                      className="bet-manual-input"
                      value={bet}
                      onChange={(e) => {
                          const val = e.target.value;
                          setBet(val === '' ? '' : Number(val)); // Allow empty
                      }}
                      onBlur={() => {
                          if (bet === '' || Number(bet) < 0.5) setBet(0.5); // Reset on blur
                      }}
                      step="0.5"
                      min="0.5"
                  />
                  <button className="adjust-btn" onClick={() => setBet(Number(((Number(bet)||0) + 0.5).toFixed(1)))}>+</button>
              </div>
          </div>

          {/* SPIN BUTTON */}
          <button 
            className="spin-btn-large" 
            onClick={spin}
            disabled={spinning && autoSpinLeft === 0}
          >
            {autoSpinLeft > 0 ? `AUTO ${autoSpinLeft}` : (spinning ? '...' : 'SPIN')}
          </button>

          {/* Auto Toggle */}
          <div className="stat-box">
              <span className="stat-label">AUTO</span>
              <button 
                className={`auto-btn ${autoSpinLeft > 0 ? 'active' : ''}`} 
                onClick={() => autoSpinLeft > 0 ? cancelAutoSpin() : setShowAutoModal(true)}
              >
                  {autoSpinLeft > 0 ? 'STOP' : 'CONFIG'}
              </button>
          </div>

          {/* Last Win */}
          <div className="stat-box">
              <span className="stat-label">LAST WIN</span>
              <span className="stat-value" style={{ color: lastWin > 0 ? '#10b981' : '#fff' }}>
                  ${lastWin}
              </span>
          </div>

      </div>
    </div>
  );
};

export default Slots;
