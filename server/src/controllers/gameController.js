const prisma = require('../utils/prisma');

// Helper to record game session
const recordGameActivity = async (userId, gameName, betAmount, winAmount) => {
    try {
        let game = await prisma.game.findUnique({ where: { name: gameName } });
        if (!game) {
            game = await prisma.game.create({
                data: { name: gameName, type: 'CASINO' }
            });
        }
        await prisma.gameSession.create({
            data: {
                userId,
                gameId: game.id,
                totalBet: betAmount,
                totalWin: winAmount,
                endTime: new Date()
            }
        });
    } catch (err) {
        console.error('Error recording game activity:', err);
    }
};

const playSlots = async (req, res) => {
  const { betAmount } = req.body;
  if (!betAmount || betAmount <= 0) return res.status(400).json({ error: 'Invalid bet amount' });

  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user || user.balance < betAmount) return res.status(400).json({ error: 'Insufficient funds' });

    // Simple slots logic: 3 reels, symbols A, B, C, D, E
    // Win if 3 match (10x), or 2 match (2x) - simplified
    const symbols = ['🍒', '🍋', '🍊', '🍇', '🔔', '💎'];
    const reel1 = symbols[Math.floor(Math.random() * symbols.length)];
    const reel2 = symbols[Math.floor(Math.random() * symbols.length)];
    const reel3 = symbols[Math.floor(Math.random() * symbols.length)];
    const result = [reel1, reel2, reel3];

    let winAmount = 0;
    if (reel1 === reel2 && reel2 === reel3) {
      if (reel1 === '💎') winAmount = betAmount * 50;
      else if (reel1 === '🔔') winAmount = betAmount * 20;
      else winAmount = betAmount * 10;
    } else if (reel1 === reel2 || reel2 === reel3 || reel1 === reel3) {
      winAmount = betAmount * 2;
    }

    const newBalance = user.balance - betAmount + winAmount;

    // Transaction for bet
    await prisma.transaction.create({
      data: { userId: user.id, amount: betAmount, type: 'BET' },
    });

    // Transaction for win (if any)
    if (winAmount > 0) {
      await prisma.transaction.create({
        data: { userId: user.id, amount: winAmount, type: 'WIN' },
      });
    }

    // Update user balance
    await prisma.user.update({
      where: { id: user.id },
      data: { balance: newBalance },
    });

    // Log game session (simplified, one session per spin for now or just log it)
    // For now, we won't create a full session object per spin to keep it simple, 
    // but in a real app we might. Let's just return the result.
    
    // Log game session
    // console.log(`[GAME] [SLOTS] User:${user.username} Bet:${betAmount} Win:${winAmount} Result:[${result.join(',')}]`);
    await recordGameActivity(user.id, 'Slots', betAmount, winAmount);
    
    res.json({ result, winAmount, newBalance });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Game error' });
  }
};


// Helper: Create and shuffle deck
const createDeck = () => {
    const suits = ['H', 'D', 'C', 'S'];
    const values = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    let deck = [];
    for (const s of suits) {
        for (const v of values) {
            deck.push({ suit: s, value: v });
        }
    }
    // Fisher-Yates shuffle
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
};

// Helper: Calculate score
const calculateScore = (hand) => {
    let score = 0;
    let aces = 0;
    for (const card of hand) {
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

// Start a new Blackjack Game
const startBlackjack = async (req, res) => {
    const { betAmount } = req.body;
    if (!betAmount || betAmount <= 0) return res.status(400).json({ error: 'Invalid bet amount' });

    try {
        const user = await prisma.user.findUnique({ where: { id: req.userId } });
        if (!user || user.balance < betAmount) return res.status(400).json({ error: 'Insufficient funds' });

        // Deduct bet
        await prisma.user.update({
             where: { id: user.id },
             data: { balance: user.balance - betAmount }
        });
        await prisma.transaction.create({
            data: { userId: user.id, amount: betAmount, type: 'BET' }
        });

        // Setup Game
        const deck = createDeck();
        const playerHand = [deck.pop(), deck.pop()];
        const dealerHand = [deck.pop(), deck.pop()]; // In real game, one is hidden, but we send all for now or hide in frontend
        
        const playerScore = calculateScore(playerHand);
        const dealerScore = calculateScore(dealerHand);

        let status = 'ACTIVE';
        let payout = 0;

        // Check Instant Blackjack
        if (playerScore === 21) {
            if (dealerScore === 21) {
                status = 'PUSH';
                payout = betAmount;
            } else {
                status = 'PLAYER_WIN'; // Blackjack pays 3:2
                payout = betAmount + (betAmount * 1.5);
            }
        }

        // Create Game Record
        const game = await prisma.blackjackGame.create({
            data: {
                userId: user.id,
                betAmount: betAmount,
                playerHand: JSON.stringify(playerHand),
                dealerHand: JSON.stringify(dealerHand),
                deck: JSON.stringify(deck),
                status: status
            }
        });

        // Handle Instant Win/Push
        if (payout > 0) {
             const updatedUser = await prisma.user.update({
                 where: { id: user.id },
                 data: { balance: { increment: payout } }
             });
             await prisma.transaction.create({
                 data: { userId: user.id, amount: payout, type: 'WIN' }
             });
             await recordGameActivity(user.id, 'Blackjack', betAmount, payout);
             return res.json({ 
                 gameId: game.id, 
                 playerHand, 
                 dealerHand, 
                 status, 
                 winAmount: payout, 
                 newBalance: updatedUser.balance 
            });
        }

        res.json({ 
            gameId: game.id, 
            playerHand, 
            dealerHand: [dealerHand[0], { value: '?', suit: '?' }], // Hide second card for frontend
            status, 
            newBalance: user.balance - betAmount 
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Game error' });
    }
};

// Player Action (Hit, Stand)
const actionBlackjack = async (req, res) => {
    const { gameId, action } = req.body; // action: 'hit' | 'stand' | 'double'
    
    try {
        const game = await prisma.blackjackGame.findUnique({ where: { id: gameId } });
        if (!game || game.userId !== req.userId || game.status !== 'ACTIVE') {
            return res.status(400).json({ error: 'Invalid game' });
        }

        let playerHand = JSON.parse(game.playerHand);
        let dealerHand = JSON.parse(game.dealerHand);
        let deck = JSON.parse(game.deck);
        let status = 'ACTIVE';
        let winAmount = 0;
        let bet = game.betAmount;

        if (action === 'hit') {
            playerHand.push(deck.pop());
            const score = calculateScore(playerHand);
            if (score > 21) {
                status = 'DEALER_WIN'; // Bust
            }
        } 
        else if (action === 'stand') {
            // Dealer Turn
            while (calculateScore(dealerHand) < 17) {
                dealerHand.push(deck.pop());
            }
            
            const pScore = calculateScore(playerHand);
            const dScore = calculateScore(dealerHand);

            if (dScore > 21 || pScore > dScore) {
                status = 'PLAYER_WIN';
                winAmount = bet * 2;
            } else if (pScore === dScore) {
                status = 'PUSH';
                winAmount = bet;
            } else {
                status = 'DEALER_WIN';
            }
        }
        else if (action === 'double') {
             // Deduct extra bet
             const user = await prisma.user.findUnique({ where: { id: req.userId } });
             if (user.balance < bet) return res.status(400).json({ error: 'Insufficient funds for double' });
             
             await prisma.user.update({
                 where: { id: user.id },
                 data: { balance: { decrement: bet } }
             });
             await prisma.transaction.create({ data: { userId: user.id, amount: bet, type: 'BET' } }); // Extra bet
             
             // Update game bet
             bet *= 2; 

             // Draw one card only
             playerHand.push(deck.pop());
             const score = calculateScore(playerHand);
             
             if (score > 21) {
                 status = 'DEALER_WIN';
             } else {
                 // Auto stand
                 while (calculateScore(dealerHand) < 17) {
                    dealerHand.push(deck.pop());
                 }
                 const dScore = calculateScore(dealerHand);
                 if (dScore > 21 || score > dScore) {
                    status = 'PLAYER_WIN';
                    winAmount = bet * 2;
                 } else if (score === dScore) {
                    status = 'PUSH';
                    winAmount = bet;
                 } else {
                    status = 'DEALER_WIN';
                 }
             }
        }

        // Update Game DB
        await prisma.blackjackGame.update({
            where: { id: game.id },
            data: {
                playerHand: JSON.stringify(playerHand),
                dealerHand: JSON.stringify(dealerHand),
                deck: JSON.stringify(deck),
                status: status,
                betAmount: bet // Update if doubled
            }
        });

        // Payout
        let newBalance = 0;
        if (status !== 'ACTIVE') {
             // Win or Push
             if (winAmount > 0) {
                 const u = await prisma.user.update({
                     where: { id: req.userId },
                     data: { balance: { increment: winAmount } }
                 });
                 newBalance = u.balance;
                 await prisma.transaction.create({ data: { userId: req.userId, amount: winAmount, type: 'WIN' } });
             } else {
                 // Just fetch balance if it was a loss or push with no winAmount
                 const u = await prisma.user.findUnique({ where: { id: req.userId } });
                 newBalance = u.balance;
             }
             // Finalize session recording for BJ
             await recordGameActivity(req.userId, 'Blackjack', bet, winAmount);
        } else {
             const u = await prisma.user.findUnique({ where: { id: req.userId } });
             newBalance = u.balance;
        }

        res.json({
            gameId,
            playerHand,
            dealerHand: status === 'ACTIVE' ? [dealerHand[0], { value: '?', suit: '?' }] : dealerHand,
            status,
            winAmount,
            newBalance
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Action error' });
    }
};

const playRoulette = async (req, res) => {
    const { bets } = req.body; // bets: Array of { type, value, amount }
    if (!bets || !Array.isArray(bets) || bets.length === 0) {
        return res.status(400).json({ error: 'Invalid bets' });
    }

    // Calculate total bet amount
    const totalBetAmount = bets.reduce((sum, bet) => sum + (Number(bet.amount) || 0), 0);
    if (totalBetAmount <= 0) return res.status(400).json({ error: 'Invalid total bet amount' });

    try {
        const user = await prisma.user.findUnique({ where: { id: req.userId } });
        if (!user || user.balance < totalBetAmount) return res.status(400).json({ error: 'Insufficient funds' });

        const resultNumber = Math.floor(Math.random() * 37); // 0-36
        const colors = { 0: 'green' };
        [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].forEach(n => colors[n] = 'red');
        [2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35].forEach(n => colors[n] = 'black');
        
        const resultColor = colors[resultNumber];
        const resultParity = resultNumber === 0 ? 'none' : (resultNumber % 2 === 0 ? 'even' : 'odd');
        // 1-12, 13-24, 25-36
        const resultDozen = resultNumber === 0 ? 'none' : (resultNumber <= 12 ? '1st 12' : (resultNumber <= 24 ? '2nd 12' : '3rd 12'));
        // column 1 (1,4,7..), 2 (2,5,8..), 3 (3,6,9..)
        const resultColumn = resultNumber === 0 ? 'none' : (resultNumber % 3 === 1 ? '1st Col' : (resultNumber % 3 === 2 ? '2nd Col' : '3rd Col'));
        // 1-18, 19-36
        const resultHalf = resultNumber === 0 ? 'none' : (resultNumber <= 18 ? '1-18' : '19-36');

        let totalWinAmount = 0;

        for (const bet of bets) {
            const { type, value, amount } = bet;
            let winMultiplier = 0;

            if (type === 'number' && parseInt(value) === resultNumber) {
                winMultiplier = 35; // 35:1
            } else if (type === 'color' && value === resultColor) {
                winMultiplier = 1; // 1:1
            } else if (type === 'parity' && value === resultParity) {
                winMultiplier = 1; // 1:1
            } else if (type === 'dozen' && value === resultDozen) {
                winMultiplier = 2; // 2:1
            } else if (type === 'column' && value === resultColumn) {
                winMultiplier = 2; // 2:1
            } else if (type === 'half' && value === resultHalf) {
                winMultiplier = 1; // 1:1
            }

            if (winMultiplier > 0) {
                // payout = bet + (bet * multiplier)
                totalWinAmount += amount + (amount * winMultiplier); 
            }
        }

        // Transactions
        // 1. Deduct total bet
        await prisma.transaction.create({ data: { userId: user.id, amount: totalBetAmount, type: 'BET' } });
        
        let newBalance = user.balance - totalBetAmount;

        // 2. Add total win if any
        if (totalWinAmount > 0) {
            await prisma.transaction.create({ data: { userId: user.id, amount: totalWinAmount, type: 'WIN' } });
            newBalance += totalWinAmount;
        }

        await prisma.user.update({ where: { id: user.id }, data: { balance: newBalance } });

        // console.log(`[GAME] [ROULETTE] User:${user.username} BetTotal:${totalBetAmount} Win:${totalWinAmount} Result:${resultNumber}(${resultColor})`);
        await recordGameActivity(user.id, 'Roulette', totalBetAmount, totalWinAmount);

        res.json({ 
            resultNumber, 
            resultColor, 
            totalWinAmount, 
            newBalance,
            results: { // Detailed results for client animation/highlighting
                number: resultNumber,
                color: resultColor,
                parity: resultParity,
                dozen: resultDozen,
                column: resultColumn,
                half: resultHalf
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Game error' });
    }
}

const getLastWin = async (req, res) => {
    try {
        const lastWinTransaction = await prisma.transaction.findFirst({
            where: {
                userId: req.userId,
                type: 'WIN'
            },
            orderBy: {
                createdAt: 'desc'
            }
        });

        if (lastWinTransaction) {
            res.json({ amount: lastWinTransaction.amount });
        } else {
            res.json({ amount: 0 });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch last win' });
    }
};


const playBalatroSpin = async (req, res) => {
    const { betAmount } = req.body;
    if (!betAmount || betAmount <= 0) return res.status(400).json({ error: 'Invalid bet amount' });

    try {
        const user = await prisma.user.findUnique({ where: { id: req.userId } });
        if (!user || user.balance < betAmount) return res.status(400).json({ error: 'Insufficient funds' });

        // Symbols & Weights
        const symbols = ['♠', '♣', '♥', '♦', 'J', 'Q', 'K', 'A', '🃏'];
        const weights = [15, 15, 15, 15, 10, 8, 6, 5, 2]; // Joker is rare
        
        // Generate 6x6 Grid
        const grid = [];
        for (let i = 0; i < 6; i++) {
            const row = [];
            for (let j = 0; j < 6; j++) {
                // Weighted Random
                let totalWeight = weights.reduce((a, b) => a + b, 0);
                let r = Math.random() * totalWeight;
                let symbol = symbols[0];
                for (let k = 0; k < symbols.length; k++) {
                    if (r < weights[k]) {
                        symbol = symbols[k];
                        break;
                    }
                    r -= weights[k];
                }
                row.push(symbol);
            }
            grid.push(row);
        }

        // Active Jokers (Powerups)
        // 30% chance to activate a joker
        const jokers = [];
        if (Math.random() < 0.3) {
            const jokerTypes = [
                { name: 'Multiplying Joker', effect: 'mult', value: 2 }, // x2 Total Win
                { name: 'Bounty Joker', effect: 'flat', value: betAmount * 5 }, // Instant Cash
                { name: 'Neon Joker', effect: 'wild_bonus', value: 1.5 } // Symbol wins worth more
            ];
            jokers.push(jokerTypes[Math.floor(Math.random() * jokerTypes.length)]);
        }

        // Calculate Wins (Cluster Pays)
        // DFS for clusters > 4
        let visited = Array(6).fill(0).map(() => Array(6).fill(false));
        let totalWin = 0;
        let winningClusters = [];

        const directions = [[0,1], [0,-1], [1,0], [-1,0]];

        for (let i = 0; i < 6; i++) {
            for (let j = 0; j < 6; j++) {
                if (visited[i][j]) continue;

                let symbol = grid[i][j];
                let stack = [[i, j]];
                let cluster = [[i, j]];
                visited[i][j] = true;
                // let isWild = symbol === '🃏'; // This variable was unused and logic simplified

                // Flood Fill
                let ptr = 0;
                while(ptr < stack.length) {
                    const [cx, cy] = stack[ptr++];
                    for (const [dx, dy] of directions) {
                        const nx = cx + dx, ny = cy + dy;
                        if (nx >= 0 && nx < 6 && ny >= 0 && ny < 6 && !visited[nx][ny]) {
                            const neighbor = grid[nx][ny];
                            // Match if same symbol OR one of them is wild (simplified: wild matches anything? No, wild acts as the CLUSTER's symbol)
                            // Let's simplified: 
                            // If current cluster started with X, it matches X or Wild. 
                            // If it started with Wild, it defines the cluster as the first non-wild neighbor? 
                            // Complex. Let's stick to exact matches for now, and Joker is just a High Value Scatter separately? 
                            // OR: Joker matches everything.
                            
                            // The original logic here was simplified to only match exact symbols for clusters.
                            // If we want Joker to act as a wild, this logic needs to be more complex.
                            // For now, sticking to the provided instruction's implied behavior (exact match for clusters, Joker as scatter).
                            if (neighbor === symbol) {
                                visited[nx][ny] = true;
                                cluster.push([nx, ny]);
                                stack.push([nx, ny]);
                            }
                        }
                    }
                }

                if (cluster.length >= 4) { // Min 4 to win
                    // Calculate Win
                    let baseValue = 0;
                    if (['♠','♣','♥','♦'].includes(symbol)) baseValue = 0.2;
                    else if (['J','Q','K'].includes(symbol)) baseValue = 0.5;
                    else if (symbol === 'A') baseValue = 1.0;
                    
                    let clusterWin = betAmount * baseValue * cluster.length;
                    
                    // Apply Neon Joker
                    if (jokers.find(j => j.effect === 'wild_bonus')) clusterWin *= 1.5;

                    totalWin += clusterWin;
                    winningClusters.push({ symbol, count: cluster.length, win: clusterWin, cells: cluster });
                }
            }
        }
        
        // Joker Scatter Pay
        let jokerCount = 0;
        grid.flat().forEach(s => { if(s === '🃏') jokerCount++; });
        if (jokerCount > 0) {
            let scatterWin = betAmount * (jokerCount * 2); // Jokers pay well
            totalWin += scatterWin;
            if (scatterWin > 0) winningClusters.push({ symbol: '🃏', count: jokerCount, win: scatterWin, scatter: true });
        }

        // Apply Global Multipliers
        const multJoker = jokers.find(j => j.effect === 'mult');
        if (multJoker) totalWin *= multJoker.value;

        // Apply Flat Bonus
        const flatJoker = jokers.find(j => j.effect === 'flat');
        if (flatJoker) totalWin += flatJoker.value;

        totalWin = Math.floor(totalWin * 100) / 100;

        // Update DB
        const newBalance = user.balance - betAmount + totalWin;
        
        await prisma.user.update({ where: { id: user.id }, data: { balance: newBalance } });
        await prisma.transaction.create({ data: { userId: user.id, amount: betAmount, type: 'BET' } });
        if (totalWin > 0) {
            await prisma.transaction.create({ data: { userId: user.id, amount: totalWin, type: 'WIN' } });
        }
        await recordGameActivity(user.id, 'Balatro Spin', betAmount, totalWin);

        res.json({
            grid,
            jokers,
            winningClusters,
            totalWin,
            newBalance
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Game error' });
    }
};

// --- MINES GAME LOGIC ---

const calculateMinesMultiplier = (tilesRevealed, bombCount) => {
    // Basic formula: combinations logic
    // (Total - Bombs) / (Total) * (Total - Bombs - 1) / (Total - 1) ...
    // Multiplier = 1 / Probability
    // Simplified fair multiplier with 1% house edge
    const totalTiles = 25;
    const safeTiles = totalTiles - bombCount;
    
    let probability = 1.0;
    for (let i = 0; i < tilesRevealed; i++) {
        probability *= (safeTiles - i) / (totalTiles - i);
    }
    
    const rawMult = 1 / probability;
    const houseEdge = 0.99;
    return Math.max(1.0, Number((rawMult * houseEdge).toFixed(2)));
};

const startMines = async (req, res) => {
    const { betAmount, bombCount } = req.body;
    if (!betAmount || betAmount <= 0) return res.status(400).json({ error: 'Invalid bet amount' });
    if (!bombCount || bombCount < 1 || bombCount > 24) return res.status(400).json({ error: 'Invalid bomb count' });

    try {
        const user = await prisma.user.findUnique({ where: { id: req.userId } });
        if (!user || user.balance < betAmount) return res.status(400).json({ error: 'Insufficient funds' });

        // Place bombs randomly
        const bombIndices = [];
        while (bombIndices.length < bombCount) {
            const idx = Math.floor(Math.random() * 25);
            if (!bombIndices.includes(idx)) bombIndices.push(idx);
        }

        // Deduct bet
        await prisma.user.update({
            where: { id: user.id },
            data: { balance: { decrement: betAmount } }
        });
        await prisma.transaction.create({
            data: { userId: user.id, amount: betAmount, type: 'BET' }
        });

        const game = await prisma.minesGame.create({
            data: {
                userId: user.id,
                betAmount,
                bombCount,
                bombs: JSON.stringify(bombIndices),
                revealed: JSON.stringify([]),
                status: 'ACTIVE',
                multiplier: 1.0
            }
        });

        res.json({
            gameId: game.id,
            betAmount,
            bombCount,
            multiplier: 1.0,
            revealed: [],
            newBalance: user.balance - betAmount
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to start Mines' });
    }
};

const flipMines = async (req, res) => {
    const { gameId, tileIndex } = req.body;
    if (tileIndex < 0 || tileIndex > 24) return res.status(400).json({ error: 'Invalid tile' });

    try {
        const game = await prisma.minesGame.findUnique({ where: { id: gameId } });
        if (!game || game.userId !== req.userId || game.status !== 'ACTIVE') {
            return res.status(400).json({ error: 'Game not found or finished' });
        }

        const bombs = JSON.parse(game.bombs);
        const revealed = JSON.parse(game.revealed);

        if (revealed.includes(tileIndex)) return res.status(400).json({ error: 'Already revealed' });

        if (bombs.includes(tileIndex)) {
            // BOOM
            await prisma.minesGame.update({
                where: { id: gameId },
                data: { status: 'BUST' }
            });
            await recordGameActivity(req.userId, 'Mines', game.betAmount, 0);
            return res.json({ status: 'BUST', bombs });
        }

        // SAFE
        revealed.push(tileIndex);
        const newMultiplier = calculateMinesMultiplier(revealed.length, game.bombCount);

        await prisma.minesGame.update({
            where: { id: gameId },
            data: {
                revealed: JSON.stringify(revealed),
                multiplier: newMultiplier
            }
        });

        res.json({
            status: 'ACTIVE',
            revealed,
            multiplier: newMultiplier,
            nextMultiplier: calculateMinesMultiplier(revealed.length + 1, game.bombCount)
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Flip failed' });
    }
};

const cashoutMines = async (req, res) => {
    const { gameId } = req.body;

    try {
        const game = await prisma.minesGame.findUnique({ where: { id: gameId } });
        if (!game || game.userId !== req.userId || game.status !== 'ACTIVE') {
            return res.status(400).json({ error: 'Invalid game' });
        }

        const revealed = JSON.parse(game.revealed);
        if (revealed.length === 0) return res.status(400).json({ error: 'Reveal at least one tile' });

        const winAmount = Number((game.betAmount * game.multiplier).toFixed(2));

        await prisma.minesGame.update({
            where: { id: gameId },
            data: { status: 'WON' }
        });

        const user = await prisma.user.update({
            where: { id: req.userId },
            data: { balance: { increment: winAmount } }
        });

        await prisma.transaction.create({
            data: { userId: req.userId, amount: winAmount, type: 'WIN' }
        });

        await recordGameActivity(req.userId, 'Mines', game.betAmount, winAmount);

        res.json({
            status: 'WON',
            winAmount,
            newBalance: user.balance,
            bombs: JSON.parse(game.bombs)
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Cashout failed' });
    }
};

const playPlinko = async (req, res) => {
    const { betAmount, rows = 14, risk = 'medium', ballCount = 1 } = req.body;

    try {
        const user = await prisma.user.findUnique({ where: { id: req.userId } });
        if (user.balance < betAmount) {
            return res.status(400).json({ error: 'Insufficient balance' });
        }

        const count = Math.max(1, Math.min(20, Number(ballCount))); // Limit to 20 balls per click
        const betPerBall = betAmount / count;

        // Deduct bet
        await prisma.user.update({
            where: { id: req.userId },
            data: { balance: { decrement: betAmount } }
        });

        await prisma.transaction.create({
            data: { userId: req.userId, amount: -betAmount, type: 'BET' }
        });

        // Multipliers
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

        const activeRows = [8, 12, 16].includes(Number(rows)) ? Number(rows) : 12;
        const activeRisk = ['low', 'medium', 'high'].includes(risk) ? risk : 'medium';

        let totalWin = 0;
        const ballResults = [];

        for (let b = 0; b < count; b++) {
            const path = [];
            let pocket = 0;
            for (let i = 0; i < activeRows; i++) {
                const step = Math.random() < 0.5 ? 0 : 1;
                path.push(step);
                pocket += step;
            }

            const multiplier = multiplierTable[activeRows][activeRisk][pocket];
            const win = Number((betPerBall * multiplier).toFixed(2));
            totalWin += win;

            ballResults.push({ path, pocket, multiplier, win });
        }

        const updatedUser = await prisma.user.update({
            where: { id: req.userId },
            data: { balance: { increment: totalWin } }
        });

        if (totalWin > 0) {
            await prisma.transaction.create({
                data: { userId: req.userId, amount: totalWin, type: 'WIN' }
            });
        }

        await recordGameActivity(req.userId, 'Plinko', betAmount, totalWin);

        res.json({
            results: ballResults,
            totalWin,
            newBalance: updatedUser.balance // Note: this is balance AFTER wins
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Plinko failed' });
    }
};

// ============== CRASH GAME ==============
const crashGames = new Map();

const startCrash = async (req, res) => {
    try {
        const { betAmount } = req.body;
        if (!betAmount || betAmount <= 0) {
            return res.status(400).json({ error: 'Invalid bet amount' });
        }

        const user = await prisma.user.findUnique({ where: { id: req.userId } });
        if (!user || user.balance < betAmount) {
            return res.status(400).json({ error: 'Insufficient funds' });
        }

        // Deduct bet
        await prisma.user.update({
            where: { id: req.userId },
            data: { balance: { decrement: betAmount } }
        });

        await prisma.transaction.create({
            data: { userId: req.userId, amount: betAmount, type: 'BET' }
        });

        // Generate crash point
        const random = Math.random();
        const crashPoint = Math.max(1.0, Math.floor((0.99 / (1 - random)) * 100) / 100);

        // Store game state
        crashGames.set(req.userId, {
            betAmount,
            crashPoint
        });

        const updatedUser = await prisma.user.findUnique({ where: { id: req.userId } });

        res.json({
            success: true,
            crashPoint,
            newBalance: updatedUser.balance
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Crash start failed' });
    }
};

const cashoutCrash = async (req, res) => {
    try {
        const { multiplier } = req.body;
        const game = crashGames.get(req.userId);

        if (!game) {
            return res.status(400).json({ error: 'No active crash game' });
        }

        const crashPoint = game.crashPoint;
        let win = 0;
        let cashed = false;

        // Check if cashout is valid
        if (multiplier <= crashPoint) {
            win = Number((game.betAmount * multiplier).toFixed(2));
            cashed = true;

            await prisma.user.update({
                where: { id: req.userId },
                data: { balance: { increment: win } }
            });

            await prisma.transaction.create({
                data: { userId: req.userId, amount: win, type: 'WIN' }
            });
        }

        await recordGameActivity(req.userId, 'Crash', game.betAmount, win);

        // ALWAYS delete the game after cashout attempt (even if it's a "bust" attempt)
        // Note: Client usually only calls this if they think they haven't crashed yet.
        crashGames.delete(req.userId);

        const updatedUser = await prisma.user.findUnique({ where: { id: req.userId } });

        res.json({
            crashPoint,
            cashed,
            win,
            newBalance: updatedUser.balance
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Crash cashout failed' });
    }
};

// ============== LIMBO GAME ==============
// Player sets target multiplier, instant win/lose based on generated result
const playLimbo = async (req, res) => {
    try {
        const { betAmount, targetMultiplier } = req.body;
        if (!betAmount || betAmount <= 0) {
            return res.status(400).json({ error: 'Invalid bet amount' });
        }
        if (!targetMultiplier || targetMultiplier < 1.01) {
            return res.status(400).json({ error: 'Target multiplier must be at least 1.01' });
        }

        const user = await prisma.user.findUnique({ where: { id: req.userId } });
        if (!user || user.balance < betAmount) {
            return res.status(400).json({ error: 'Insufficient funds' });
        }

        // Deduct bet
        await prisma.user.update({
            where: { id: req.userId },
            data: { balance: { decrement: betAmount } }
        });

        await prisma.transaction.create({
            data: { userId: req.userId, amount: betAmount, type: 'BET' }
        });

        // Generate result: result = 0.99 / random
        const random = Math.random();
        const result = Math.max(1.0, Math.floor((0.99 / random) * 100) / 100);

        let win = 0;
        const won = result >= targetMultiplier;

        if (won) {
            win = Number((betAmount * targetMultiplier).toFixed(2));

            await prisma.user.update({
                where: { id: req.userId },
                data: { balance: { increment: win } }
            });

            await prisma.transaction.create({
                data: { userId: req.userId, amount: win, type: 'WIN' }
            });
        }

        await recordGameActivity(req.userId, 'Limbo', betAmount, win);

        const updatedUser = await prisma.user.findUnique({ where: { id: req.userId } });

        res.json({
            result,
            targetMultiplier,
            won,
            win,
            newBalance: updatedUser.balance
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Limbo game failed' });
    }
};

// ============== HI-LO GAME ==============
// In-memory storage for active Hi-Lo games (simplified - production would use Redis/DB)
const hiLoGames = new Map();

const startHiLo = async (req, res) => {
    try {
        const { betAmount } = req.body;
        if (!betAmount || betAmount <= 0) {
            return res.status(400).json({ error: 'Invalid bet amount' });
        }

        const user = await prisma.user.findUnique({ where: { id: req.userId } });
        if (!user || user.balance < betAmount) {
            return res.status(400).json({ error: 'Insufficient funds' });
        }

        // Deduct bet
        await prisma.user.update({
            where: { id: req.userId },
            data: { balance: { decrement: betAmount } }
        });

        await prisma.transaction.create({
            data: { userId: req.userId, amount: betAmount, type: 'BET' }
        });

        // Generate first card (1-13, where 1=Ace, 11=J, 12=Q, 13=K)
        const firstCard = Math.floor(Math.random() * 13) + 1;

        // Store game state
        hiLoGames.set(req.userId, {
            betAmount,
            currentCard: firstCard,
            multiplier: 1.0,
            history: [firstCard]
        });

        const updatedUser = await prisma.user.findUnique({ where: { id: req.userId } });

        res.json({
            currentCard: firstCard,
            multiplier: 1.0,
            potentialWin: betAmount,
            newBalance: updatedUser.balance
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Hi-Lo start failed' });
    }
};

const guessHiLo = async (req, res) => {
    try {
        const { guess } = req.body; // 'higher' or 'lower'
        if (!['higher', 'lower'].includes(guess)) {
            return res.status(400).json({ error: 'Guess must be "higher" or "lower"' });
        }

        const game = hiLoGames.get(req.userId);
        if (!game) {
            return res.status(400).json({ error: 'No active Hi-Lo game' });
        }

        const currentCard = game.currentCard;
        const nextCard = Math.floor(Math.random() * 13) + 1;

        // Determine if guess is correct
        let correct = false;
        if (guess === 'higher' && nextCard > currentCard) correct = true;
        if (guess === 'lower' && nextCard < currentCard) correct = true;
        if (nextCard === currentCard) correct = true; // Tie counts as win

        if (correct) {
            // Calculate multiplier based on probability
            // Higher card from X: (13 - X) / 13 probability
            // Lower card from X: (X - 1) / 13 probability
            let probability;
            if (guess === 'higher') {
                probability = (13 - currentCard) / 13;
            } else {
                probability = (currentCard - 1) / 13;
            }
            probability = Math.max(0.1, probability); // Min 10% to avoid infinite multiplier
            const addedMultiplier = 0.99 / probability;
            game.multiplier = Number((game.multiplier * addedMultiplier).toFixed(2));
            game.currentCard = nextCard;
            game.history.push(nextCard);

            res.json({
                correct: true,
                previousCard: currentCard,
                currentCard: nextCard,
                multiplier: game.multiplier,
                potentialWin: Number((game.betAmount * game.multiplier).toFixed(2)),
                history: game.history
            });
        } else {
            // Bust!
            hiLoGames.delete(req.userId);
            await recordGameActivity(req.userId, 'Hi-Lo', game.betAmount, 0);

            res.json({
                correct: false,
                previousCard: currentCard,
                drawnCard: nextCard,
                multiplier: 0,
                potentialWin: 0,
                bust: true
            });
        }

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Hi-Lo guess failed' });
    }
};

const cashoutHiLo = async (req, res) => {
    try {
        const game = hiLoGames.get(req.userId);
        if (!game) {
            return res.status(400).json({ error: 'No active Hi-Lo game' });
        }

        const win = Number((game.betAmount * game.multiplier).toFixed(2));

        await prisma.user.update({
            where: { id: req.userId },
            data: { balance: { increment: win } }
        });

        await prisma.transaction.create({
            data: { userId: req.userId, amount: win, type: 'WIN' }
        });

        await recordGameActivity(req.userId, 'Hi-Lo', game.betAmount, win);

        hiLoGames.delete(req.userId);

        const updatedUser = await prisma.user.findUnique({ where: { id: req.userId } });

        res.json({
            win,
            multiplier: game.multiplier,
            newBalance: updatedUser.balance
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Hi-Lo cashout failed' });
    }
};

// ============== HIGH NOON SLOTS (RDR2 Theme) 🤠 ==============
const playHighNoonSlots = async (req, res) => {
    const { betAmount } = req.body;
    if (!betAmount || betAmount <= 0) return res.status(400).json({ error: 'Invalid bet amount' });

    try {
        const user = await prisma.user.findUnique({ where: { id: req.userId } });
        if (!user || user.balance < betAmount) return res.status(400).json({ error: 'Insufficient funds' });

        // Symbols
        // Low: Q, K, A (Style: Wood/Iron)
        // Mid: BOOT, WHISKEY, HAT, DYNAMITE
        // High: REVOLVER, HORSE, ARTHUR
        // Special: SHERIFF (Sticky Wild), WANTED (Scatter)
        // REMOVED: 10, J (to reduce clutter and increase hit rate)
        const symbols = ['Q', 'K', 'A', 'BOOT', 'WHISKEY', 'HAT', 'DYNAMITE', 'REVOLVER', 'HORSE', 'ARTHUR', 'SHERIFF', 'WANTED'];
        const weights = [12, 12, 12, 10, 10, 9, 8, 7, 6, 4, 3, 2]; // Total: ~95
        
        // 5 Reels x 3 Rows (Standard Western Grid)
        const grid = [];
        for (let i = 0; i < 5; i++) {
            const reel = [];
            for (let j = 0; j < 3; j++) {
                let totalWeight = weights.reduce((a, b) => a + b, 0);
                let r = Math.random() * totalWeight;
                let symbol = symbols[0];
                for (let k = 0; k < symbols.length; k++) {
                    if (r < weights[k]) {
                        symbol = symbols[k];
                        break;
                    }
                    r -= weights[k];
                }
                reel.push(symbol);
            }
            grid.push(reel);
        }

        // Logic: 
        // 1. Wild Logic (Sheriff Badges count for anything except Scatter)
        // Note: Frontend handles the "Sticky" visual for free spins, backend just processes result.
        
        let totalWin = 0;
        const winningLines = [];

        // Check for each symbol
        const checkSymbols = ['Q', 'K', 'A', 'BOOT', 'WHISKEY', 'HAT', 'DYNAMITE', 'REVOLVER', 'HORSE', 'ARTHUR'];

        checkSymbols.forEach(sym => {
            let consecutiveReels = 0;
            
            for (let i = 0; i < 5; i++) {
                if (grid[i].includes(sym) || grid[i].includes('SHERIFF')) {
                    consecutiveReels++;
                } else {
                    break;
                }
            }

            if (consecutiveReels >= 3) {
                // Calculate payout
                let basePay = 0;
                switch(sym) {
                    case 'Q': case 'K': case 'A': basePay = 0.5; break; // Boosted from 0.2/0.3
                    case 'BOOT': case 'WHISKEY': basePay = 1.5; break; // Boosted from 0.8
                    case 'HAT': case 'DYNAMITE': basePay = 3.0; break; // Boosted from 1.2
                    case 'REVOLVER': basePay = 10.0; break; // Boosted from 2.5
                    case 'HORSE': basePay = 25.0; break; // Boosted from 5.0
                    case 'ARTHUR': basePay = 50.0; break; // LEGENDARY (Boosted from 10.0)
                }
                
                if (consecutiveReels === 4) basePay *= 2;
                if (consecutiveReels === 5) basePay *= 5;

                totalWin += betAmount * basePay;
                winningLines.push({ symbol: sym, count: consecutiveReels, win: betAmount * basePay });
            }
        });

        // 3. Duel Bonus (Scatters)
        let scatterCount = 0;
        grid.forEach(reel => {
            reel.forEach(s => { if (s === 'WANTED') scatterCount++; });
        });

        let freeSpins = 0;
        if (scatterCount >= 3) {
            freeSpins = 5 + (scatterCount - 3) * 2; // 3 Scatters = 5 spins, 4 = 7, etc.
            totalWin += betAmount * 10; // Bounty Reward (Boosted from 5x)
            winningLines.push({ symbol: 'WANTED', count: scatterCount, win: betAmount * 10, isBonus: true });
        }

        totalWin = Math.floor(totalWin * 100) / 100;

        // DB Updates
        const newBalance = user.balance - betAmount + totalWin;
        await prisma.user.update({ where: { id: user.id }, data: { balance: newBalance } });
        
        await prisma.transaction.create({ data: { userId: req.userId, amount: betAmount, type: 'BET' } });
        if (totalWin > 0) {
            await prisma.transaction.create({ data: { userId: req.userId, amount: totalWin, type: 'WIN' } });
        }
        await recordGameActivity(req.userId, 'High Noon Slots', betAmount, totalWin);

        res.json({
            grid,
            totalWin,
            newBalance,
            winningLines,
            freeSpins
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'HighNoon Slots error' });
    }
};

module.exports = { 
    playSlots, startBlackjack, actionBlackjack, playRoulette, getLastWin, 
    startMines, flipMines, cashoutMines, playPlinko,
    startCrash, cashoutCrash, playLimbo, startHiLo, guessHiLo, cashoutHiLo,
    playBalatroSpin, playHighNoonSlots
};
