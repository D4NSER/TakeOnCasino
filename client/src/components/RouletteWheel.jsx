import React, { useEffect, useState } from 'react';
import './RouletteWheel.css';

const RouletteWheel = ({ spinning, resultNumber, onSpinComplete }) => {
  const [rotation, setRotation] = useState(0);

  // European Roulette Order
  const numbers = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  
  // Calculate angle for a specific number
  const getAngleForNumber = (number) => {
    const index = numbers.indexOf(number);
    if (index === -1) return 0;
    
    // Each segment is ~9.7297 degrees
    const anglePerSegment = 360 / 37;
    
    // To land at TOP (0deg), we need to rotate the container such that the segment at 'index'
    // moves to angle 0.
    // By default, segments are rendered at: index * anglePerSegment (CW from 0).
    // Segment 0 is at 0. Segment 1 is at 9.7 (right of top), etc.
    // If Result is Segment 1 (at 9.7), we need to rotate wheel by -9.7 (CCW) or +350.3 (CW).
    
    // Rotation = - (index * anglePerSegment)
    // Add 360 to keep it positive if desired
    const targetRotation = (360 - (index * anglePerSegment)) % 360;
    return targetRotation;
  };

  useEffect(() => {
    if (spinning && resultNumber !== null) {
      const targetAngle = getAngleForNumber(resultNumber);
      
      // Calculate extra spins (at least 5 full rotations)
      // 5 * 360 = 1800
      const extraSpins = 360 * 5; 
      
      // Current rotation modulo 360 gives us current position
      // We want to arrive at targetAngle
      // delta = targetAngle - (rotation % 360)
      // if delta < 0 delta += 360
      // final = rotation + extraSpins + delta
      
      const currentMod = rotation % 360;
      let diff = targetAngle - currentMod;
      if (diff < 0) diff += 360;
      
      // Ensure big movement
      const finalRotation = rotation + extraSpins + diff;
      
      setRotation(finalRotation);

      const timeout = setTimeout(() => {
        onSpinComplete();
      }, 4000); // Animation duration

      return () => clearTimeout(timeout);
    }
  }, [spinning, resultNumber]);

  return (
    <div className="roulette-wheel-container">
      <div 
        className="roulette-wheel" 
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        <div className="wheel-rim"></div>
        <div className="wheel-inner">
          {numbers.map((number, index) => {
             const angle = (360 / 37) * index;
             let color = 'var(--danger)';
             if (number === 0) color = 'var(--success)';
             else if ([2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35].includes(number)) color = '#1e293b'; // black

             return (
               <div 
                 key={number} 
                 className="wheel-segment" 
                 style={{ 
                   transform: `rotate(${angle}deg)`,
                   backgroundColor: color
                 }}
               >
                 <span className="wheel-number">{number}</span>
               </div>
             );
          })}
        </div>
        <div className="wheel-center"></div>
      </div>
      <div className="wheel-marker"></div>
    </div>
  );
};

export default RouletteWheel;
