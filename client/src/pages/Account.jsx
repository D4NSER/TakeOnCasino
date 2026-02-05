import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, AreaChart, Area, BarChart, Bar, Legend
} from 'recharts';
import './Account.css';

const Account = () => {
    const [stats, setStats] = useState(null);
    const [activeTab, setActiveTab] = useState('overview');
    const [loading, setLoading] = useState(true);

    const fetchStats = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get('http://localhost:3000/api/user/stats', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setStats(res.data);
            if (loading) setLoading(false);
        } catch (err) {
            console.error('Error fetching stats:', err);
        }
    };

    useEffect(() => {
        fetchStats();
        const interval = setInterval(fetchStats, 3000); // Poll every 3 seconds
        return () => clearInterval(interval);
    }, []);

    if (loading) return <div className="account-container"><p>Loading your profile...</p></div>;
    if (!stats) return <div className="account-container"><p>Failed to load statistics.</p></div>;

    const COLORS = ['#3b82f6', '#10b981', '#fbbf24', '#ef4444', '#a855f7'];

    return (
        <div className="account-container animate-fade-in">
            <header className="account-header">
                <h1>Dashboard</h1>
                <p>Welcome back! Statistics update live every 3 seconds.</p>
            </header>

            <div className="tabs-nav">
                {['overview', 'financials', 'gaming', 'history'].map(tab => (
                    <button 
                        key={tab} 
                        className={`tab-btn ${activeTab === tab ? 'active' : ''}`}
                        onClick={() => setActiveTab(tab)}
                    >
                        {tab.toUpperCase()}
                    </button>
                ))}
            </div>

            {activeTab === 'overview' && (
                <div className="tab-content">
                    <div className="stats-grid">
                        <div className="stat-card">
                            <span className="stat-label">Total Profit</span>
                            <span className={`stat-value ${stats.financials.netProfit >= 0 ? 'profit-pos' : 'profit-neg'}`}>
                                ${stats.financials.netProfit.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Current Balance</span>
                            <span className="stat-value" style={{ color: '#10b981' }}>
                                ${stats.financials.currentBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Win Rate</span>
                            <span className="stat-value">{stats.gaming.winRate}%</span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Biggest Win</span>
                            <span className="stat-value" style={{ color: '#fbbf24' }}>
                                ${stats.gaming.biggestWin.toLocaleString()}
                            </span>
                        </div>
                    </div>

                    <div className="charts-grid">
                        <div className="chart-container">
                            <h2 className="chart-title">Profit Trend (Live)</h2>
                            <ResponsiveContainer width="100%" height={350}>
                                <AreaChart data={stats.profitHistory}>
                                    <defs>
                                        <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                                    <XAxis 
                                        dataKey="date" 
                                        hide 
                                    />
                                    <YAxis stroke="#64748b" fontSize={12} tickFormatter={(val) => `$${val}`} />
                                    <Tooltip 
                                        contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }}
                                        itemStyle={{ color: '#fff' }}
                                        labelFormatter={(label) => new Date(label).toLocaleTimeString()}
                                    />
                                    <Area 
                                        type="monotone" 
                                        dataKey="profit" 
                                        stroke="#3b82f6" 
                                        strokeWidth={3} 
                                        fillOpacity={1} 
                                        fill="url(#colorProfit)" 
                                        animationDuration={500}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>

                        <div className="chart-container">
                            <h2 className="chart-title">Game Distribution</h2>
                            <ResponsiveContainer width="100%" height={350}>
                                <PieChart>
                                    <Pie
                                        data={stats.gameDistribution.length > 0 ? stats.gameDistribution : [{name: 'No Data', value: 1}]}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={60}
                                        outerRadius={100}
                                        paddingAngle={5}
                                        dataKey="value"
                                    >
                                        {stats.gameDistribution.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip 
                                         contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px' }}
                                    />
                                    <Legend verticalAlign="bottom" height={36}/>
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'financials' && (
                <div className="tab-content animate-slide-up">
                    <div className="stats-grid">
                        <div className="stat-card">
                            <span className="stat-label">Deposited</span>
                            <span className="stat-value" style={{ color: '#3b82f6' }}>${stats.financials.totalDeposited.toLocaleString()}</span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Withdrawn</span>
                            <span className="stat-value" style={{ color: '#ef4444' }}>${stats.financials.totalWithdrawn.toLocaleString()}</span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Wins Contribution</span>
                            <span className="stat-value" style={{ color: '#10b981' }}>${stats.financials.totalWon.toLocaleString()}</span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Balance</span>
                            <span className="stat-value" style={{ color: '#fbbf24' }}>${stats.financials.currentBalance.toLocaleString()}</span>
                        </div>
                    </div>

                    <div className="charts-grid advanced-financials">
                        {/* Source Pie Chart */}
                        <div className="chart-container glass-inset">
                            <h2 className="chart-title">Source of Funds</h2>
                            <ResponsiveContainer width="100%" height={300}>
                                <PieChart>
                                    <Pie
                                        data={[
                                            { name: 'Deposits', value: stats.financials.totalDeposited },
                                            { name: 'Profit/Wins', value: Math.max(0, stats.financials.totalWon - stats.financials.totalWagered) }
                                        ]}
                                        cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={10} dataKey="value"
                                    >
                                        <Cell fill="#3b82f6" />
                                        <Cell fill="#10b981" />
                                    </Pie>
                                    <Tooltip contentStyle={{ background: '#1e293b', border: 'none', borderRadius: '12px' }} />
                                    <Legend />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>

                        {/* Cumulative Area Chart */}
                        <div className="chart-container glass-inset">
                            <h2 className="chart-title">Cashflow Growth (Cumulative)</h2>
                            <ResponsiveContainer width="100%" height={300}>
                                <AreaChart data={stats.financials.cumulativeCashflow}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                                    <XAxis dataKey="date" hide />
                                    <YAxis stroke="#64748b" fontSize={10} />
                                    <Tooltip contentStyle={{ background: '#1e293b', border: 'none', borderRadius: '12px' }} />
                                    <Area type="monotone" dataKey="deposits" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.1} strokeWidth={2} />
                                    <Area type="monotone" dataKey="withdrawals" stroke="#ef4444" fill="#ef4444" fillOpacity={0.1} strokeWidth={2} />
                                    <Legend />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="charts-grid full-width">
                        <div className="chart-container">
                            <h2 className="chart-title">Monthly P&L Velocity</h2>
                            <ResponsiveContainer width="100%" height={300}>
                                <BarChart data={stats.financials.monthly}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                                    <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickFormatter={(val) => new Date(val).toLocaleDateString(undefined, {month: 'short'})} />
                                    <YAxis stroke="#64748b" fontSize={11} />
                                    <Tooltip contentStyle={{ background: '#1e293b', border: 'none', borderRadius: '12px' }} />
                                    <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
                                        {stats.financials.monthly.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.profit >= 0 ? '#10b981' : '#ef4444'} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="ledger-section">
                        <h2 className="section-title">Transaction Ledger</h2>
                        <div className="stats-table-container glass-ledger">
                            <table className="stats-table">
                                <thead>
                                    <tr>
                                        <th>Type</th>
                                        <th>Date</th>
                                        <th>Amount</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {[...stats.profitHistory].reverse().slice(0, 10).map((point, idx) => (
                                        <tr key={idx}>
                                            <td>
                                                <span className={`type-badge ${point.type.toLowerCase()}`}>
                                                    {point.type}
                                                </span>
                                            </td>
                                            <td>{new Date(point.date).toLocaleDateString()}</td>
                                            <td className={point.type === 'WIN' || point.type === 'DEPOSIT' ? 'text-pos' : 'text-neg'}>
                                                {point.type === 'WIN' || point.type === 'DEPOSIT' ? '+' : '-'}${point.amount.toLocaleString()}
                                            </td>
                                            <td><span className="status-dot"></span> Completed</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'gaming' && (
                <div className="tab-content animate-slide-up">
                    <div className="charts-grid full-width">
                        <div className="chart-container">
                            <h2 className="chart-title">Net Profit by Game ($)</h2>
                            <ResponsiveContainer width="100%" height={350}>
                                <BarChart data={stats.gaming.perGame} layout="vertical">
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                                    <XAxis type="number" stroke="#64748b" fontSize={12} />
                                    <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={12} width={120} />
                                    <Tooltip 
                                        contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '12px' }}
                                    />
                                    <Bar dataKey="net" radius={[0, 4, 4, 0]}>
                                        {stats.gaming.perGame.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.net >= 0 ? '#10b981' : '#ef4444'} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <h2 style={{ margin: '20px 0', fontSize: '1.5rem', fontWeight: '700' }}>Individual Game Stats</h2>
                    <div className="game-stats-grid">
                        {stats.gaming.perGame.map((game, idx) => (
                            <div key={idx} className="game-stat-card">
                                <div className="game-card-header">
                                    <h3>{game.name}</h3>
                                    <span className={`roi-badge ${game.roi >= 0 ? 'pos' : 'neg'}`}>{game.roi}% ROI</span>
                                </div>
                                <div className="game-card-body">
                                    <div className="mini-stat">
                                        <span>Plays</span>
                                        <strong>{game.plays}</strong>
                                    </div>
                                    <div className="mini-stat">
                                        <span>Wagered</span>
                                        <strong>${game.wagered.toLocaleString()}</strong>
                                    </div>
                                    <div className="mini-stat">
                                        <span>Net P/L</span>
                                        <strong className={game.net >= 0 ? 'text-pos' : 'text-neg'}>
                                            ${game.net.toLocaleString()}
                                        </strong>
                                    </div>
                                    <div className="mini-stat">
                                        <span>Best Win</span>
                                        <strong style={{ color: '#fbbf24' }}>${game.bestWin.toLocaleString()}</strong>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {activeTab === 'history' && (
                <div className="tab-content">
                    <div className="stats-table-container">
                        <table className="stats-table">
                            <thead>
                                <tr>
                                    <th>Event</th>
                                    <th>Date/Time</th>
                                    <th>Amount</th>
                                    <th>Balance Point</th>
                                </tr>
                            </thead>
                            <tbody>
                                {[...stats.profitHistory].reverse().map((point, idx) => (
                                    <tr key={idx} className={point.type === 'WIN' ? 'win-row' : 'loss-row'}>
                                        <td>{point.type}</td>
                                        <td>{new Date(point.date).toLocaleString()}</td>
                                        <td style={{ fontWeight: 'bold' }}>{point.type === 'WIN' ? `+$${point.amount}` : `-$${point.amount}`}</td>
                                        <td>${point.profit}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Account;
