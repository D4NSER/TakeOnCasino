const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

exports.getUserStats = async (req, res) => {
    try {
        const userId = req.userId;

        // 1. Fetch All Relevant Data
        const [transactions, sessions] = await Promise.all([
            prisma.transaction.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
            prisma.gameSession.findMany({ where: { userId }, include: { game: true }, orderBy: { startTime: 'asc' } })
        ]);

        // 2. Financial Totals (Source: Transaction)
        const financials = {
            totalDeposited: transactions.filter(t => t.type === 'DEPOSIT').reduce((sum, t) => sum + t.amount, 0),
            totalWithdrawn: transactions.filter(t => t.type === 'WITHDRAW').reduce((sum, t) => sum + t.amount, 0),
            totalWagered: transactions.filter(t => t.type === 'BET').reduce((sum, t) => sum + t.amount, 0),
            totalWon: transactions.filter(t => t.type === 'WIN').reduce((sum, t) => sum + t.amount, 0),
        };

        financials.netProfit = financials.totalWon - financials.totalWagered;
        
        // Accurate current balance check
        const user = await prisma.user.findUnique({ where: { id: userId }, select: { balance: true } });
        financials.currentBalance = user?.balance || 0;

        // 3. Detailed Gaming Performance
        const gameStats = {};
        sessions.forEach(s => {
            const name = s.game.name;
            if (!gameStats[name]) {
                gameStats[name] = { name, plays: 0, wagered: 0, won: 0, bestWin: 0 };
            }
            gameStats[name].plays++;
            gameStats[name].wagered += s.totalBet;
            gameStats[name].won += s.totalWin;
            if (s.totalWin > gameStats[name].bestWin) gameStats[name].bestWin = s.totalWin;
        });

        const gaming = {
            totalSessions: sessions.length,
            totalWagered: financials.totalWagered,
            totalWon: financials.totalWon,
            netProfit: financials.netProfit,
            winRate: sessions.length > 0
                ? ((sessions.filter(s => s.totalWin > s.totalBet).length / sessions.length) * 100).toFixed(1)
                : 0,
            biggestWin: Math.max(...transactions.filter(t => t.type === 'WIN').map(t => t.amount), 0),
            favoriteGame: Object.values(gameStats).sort((a, b) => b.plays - a.plays)[0]?.name || 'None',
            perGame: Object.values(gameStats).map(g => ({
                ...g,
                net: g.won - g.wagered,
                roi: g.wagered > 0 ? ((g.won - g.wagered) / g.wagered * 100).toFixed(1) : 0
            })).sort((a, b) => b.net - a.net) // Sort by most profitable
        };

        // 4. Graph Data (Source: Transactions for real-time profit history)
        const profitHistory = [];
        const cumulativeCashflow = []; // New: Running totals for Deposits/Withdrawals
        const monthlyStats = {}; // For Financials Bar Chart
        let runningProfit = 0;
        let runningDeposits = 0;
        let runningWithdrawals = 0;
        
        transactions.forEach(t => {
            if (t.type === 'BET') runningProfit -= t.amount;
            if (t.type === 'WIN') runningProfit += t.amount;
            if (t.type === 'DEPOSIT') runningDeposits += t.amount;
            if (t.type === 'WITHDRAW') runningWithdrawals += t.amount;
            
            // Monthly Aggregation
            const monthKey = t.createdAt.toISOString().slice(0, 7); // YYYY-MM
            if (!monthlyStats[monthKey]) monthlyStats[monthKey] = { date: monthKey, profit: 0, deposits: 0, withdrawals: 0 };
            
            if (t.type === 'BET') monthlyStats[monthKey].profit -= t.amount;
            if (t.type === 'WIN') monthlyStats[monthKey].profit += t.amount;
            if (t.type === 'DEPOSIT') monthlyStats[monthKey].deposits += t.amount;
            if (t.type === 'WITHDRAW') monthlyStats[monthKey].withdrawals += t.amount;

            // Trend points
            const dateStr = t.createdAt.toISOString();
            
            if (t.type === 'BET' || t.type === 'WIN') {
                profitHistory.push({
                    date: dateStr,
                    profit: Number(runningProfit.toFixed(2)),
                    type: t.type,
                    amount: t.amount
                });
            }

            if (t.type === 'DEPOSIT' || t.type === 'WITHDRAW') {
                cumulativeCashflow.push({
                    date: dateStr,
                    deposits: runningDeposits,
                    withdrawals: runningWithdrawals
                });
            }
        });

        // 5. Game Distribution (Pie Chart)
        const gameDistribution = Object.entries(sessions.reduce((acc, s) => {
            acc[s.game.name] = (acc[s.game.name] || 0) + s.totalBet;
            return acc;
        }, {})).map(([name, value]) => ({ name, value }));

        res.json({
            financials: { 
                ...financials, 
                monthly: Object.values(monthlyStats).sort((a, b) => a.date.localeCompare(b.date)),
                cumulativeCashflow: cumulativeCashflow.slice(-50) // Limit points for performance
            },
            gaming,
            profitHistory: profitHistory.slice(-100), // Live trend
            gameDistribution
        });

    } catch (error) {
        console.error('Error fetching user stats:', error);
        res.status(500).json({ message: 'Error fetching statistics' });
    }
};
