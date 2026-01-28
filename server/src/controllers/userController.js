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

        // 3. Gaming Performance
        const gaming = {
            totalSessions: sessions.length,
            totalWagered: financials.totalWagered,
            totalWon: financials.totalWon,
            netProfit: financials.netProfit,
            winRate: sessions.length > 0
                ? ((sessions.filter(s => s.totalWin > s.totalBet).length / sessions.length) * 100).toFixed(1)
                : 0,
            biggestWin: Math.max(...transactions.filter(t => t.type === 'WIN').map(t => t.amount), 0),
            favoriteGame: sessions.length > 0 
                ? Object.entries(sessions.reduce((acc, s) => {
                    acc[s.game.name] = (acc[s.game.name] || 0) + 1;
                    return acc;
                }, {})).sort((a, b) => b[1] - a[1])[0][0]
                : 'None'
        };

        // 4. Graph Data (Source: Transactions for real-time profit history)
        const profitHistory = [];
        let runningProfit = 0;
        
        // Map transactions to a profit trend line
        transactions.forEach(t => {
            if (t.type === 'BET') runningProfit -= t.amount;
            if (t.type === 'WIN') runningProfit += t.amount;
            
            // Only push points for gaming activity
            if (t.type === 'BET' || t.type === 'WIN') {
                profitHistory.push({
                    date: t.createdAt.toISOString(),
                    profit: Number(runningProfit.toFixed(2)),
                    type: t.type,
                    amount: t.amount
                });
            }
        });

        // 5. Game Distribution (Pie Chart) - Stays with sessions for now
        const gameDistribution = Object.entries(sessions.reduce((acc, s) => {
            acc[s.game.name] = (acc[s.game.name] || 0) + s.totalBet;
            return acc;
        }, {})).map(([name, value]) => ({ name, value }));

        res.json({
            financials,
            gaming,
            profitHistory: profitHistory.slice(-100), // More points for a smoother live graph
            gameDistribution
        });

    } catch (error) {
        console.error('Error fetching user stats:', error);
        res.status(500).json({ message: 'Error fetching statistics' });
    }
};
