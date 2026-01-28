import React, { useState } from 'react';
import './RouletteTable.css';

const RouletteTable = ({ onBet, bets }) => {
  const [hovered, setHovered] = useState(null);

  // Helper to calculate chip stack amount for a spot
  const getBetAmount = (type, value) => {
    return bets.filter(b => b.type === type && b.value === value)
               .reduce((sum, b) => sum + b.amount, 0);
  };

  const renderSpot = (label, type, value, className, style = {}) => {
    const amount = getBetAmount(type, value);
    return (
      <div 
        className={`bet-spot ${className}`} 
        style={style}
        onClick={() => onBet(type, value)}
        onMouseEnter={() => setHovered(`${type}-${value}`)}
        onMouseLeave={() => setHovered(null)}
      >
        <span className="spot-label">{label}</span>
        {amount > 0 && <div className="chip-stack">{amount}</div>}
      </div>
    );
  };

  // Grid layout helper
  const renderNumberGrid = () => {
    const numbers = [];
    // Rows: 3, 6, 9... (which correspond to columns in the game logic, confusing naming)
    // Actually: Row 3 is [3, 6, 9...], Row 2 is [2, 5, 8...], Row 1 is [1, 4, 7...]
    // "2 to 1" for Row 3 covers 3, 6, 9... which logic calls '3rd Col' usually?
    // Let's check gameController logic:
    // resultColumn = resultNumber % 3 === 1 ? '1st Col' : (resultNumber % 3 === 2 ? '2nd Col' : '3rd Col')
    // 1st Col contains 1, 4, 7... (Row 1 here)
    // 3rd Col contains 3, 6, 9... (Row 3 here)
    
    // So loop r=3 (Top) -> '3rd Col'
    // loop r=2 (Mid) -> '2nd Col'
    // loop r=1 (Bot) -> '1st Col'

    for (let r = 3; r >= 1; r--) {
        for (let c = 0; c < 12; c++) {
            const num = r + (c * 3);
            let color = 'red-number';
            if ([2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35].includes(num)) {
                color = 'black-number';
            }
            numbers.push(renderSpot(num.toString(), 'number', num.toString(), `number-spot ${color}`, { gridArea: 'auto' }));
        }
        // Add 2 to 1 spot at end of row
        const colName = r === 1 ? '1st Col' : (r === 2 ? '2nd Col' : '3rd Col');
        numbers.push(renderSpot('2:1', 'column', colName, 'column-spot', { gridArea: 'auto' }));
    }
    return numbers;
  };

  return (
    <div className="roulette-table">
      <div className="table-grid">
        {/* Zero */}
        <div className="zero-column">
             {renderSpot('0', 'number', '0', 'zero-spot')}
        </div>

        {/* Numbers Grid */}
        <div className="numbers-grid">
            {renderNumberGrid()}
        </div>

        {/* Outside Bets */}
        <div className="outside-bets">
             <div className="dozens-row">
                 {renderSpot('1st 12', 'dozen', '1st 12', 'outside-spot')}
                 {renderSpot('2nd 12', 'dozen', '2nd 12', 'outside-spot')}
                 {renderSpot('3rd 12', 'dozen', '3rd 12', 'outside-spot')}
             </div>
             <div className="even-money-row">
                 {renderSpot('1-18', 'half', '1-18', 'outside-spot')}
                 {renderSpot('EVEN', 'parity', 'even', 'outside-spot')}
                 {renderSpot('RED', 'color', 'red', 'outside-spot red-bg')}
                 {renderSpot('BLACK', 'color', 'black', 'outside-spot black-bg')}
                 {renderSpot('ODD', 'parity', 'odd', 'outside-spot')}
                 {renderSpot('19-36', 'half', '19-36', 'outside-spot')}
             </div>
        </div>
      </div>
    </div>
  );
};

export default RouletteTable;
