import React, { useEffect, useState, useRef } from 'react';
import '../pages/Slots.css';

const SYMBOLS = ['🍒', '🍋', '🍊', '🍇', '🔔', '💎'];

const SlotReel = ({ spinning, finalSymbol, stopDelay }) => {
    // We render a strip of symbols to simulate movement
    // When spinning, we just loop a CSS animation
    // When stopping, we snap to the final symbol
    
    const [currentSymbol, setCurrentSymbol] = useState('🍒');
    const [isSpinning, setIsSpinning] = useState(false);

    useEffect(() => {
        if (spinning) {
            setIsSpinning(true);
        } else {
            // Stop logic
            // Add a slight delay based on prop to cascade the stops (1st reel, then 2nd...)
            const timer = setTimeout(() => {
                setIsSpinning(false);
                setCurrentSymbol(finalSymbol || '❓');
            }, stopDelay);
            return () => clearTimeout(timer);
        }
    }, [spinning, finalSymbol, stopDelay]);

    return (
        <div className="slot-reel-window">
            {/* If spinning, show a moving strip or blurred version */}
            {isSpinning ? (
                <div className="slot-reel-strip reel-spinning">
                    {/* Repeat symbols for the blur effect loop */}
                    <div className="slot-symbol">🍒</div>
                    <div className="slot-symbol">💎</div>
                    <div className="slot-symbol">7️⃣</div>
                </div>
            ) : (
                <div className="slot-reel-strip">
                    <div className="slot-symbol animate-bounce-in">
                        {currentSymbol}
                    </div>
                </div>
            )}
        </div>
    );
};

export default SlotReel;
