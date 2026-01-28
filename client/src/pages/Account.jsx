import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, AreaChart, Area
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
                                         contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'financials' && (
                <div className="tab-content">
                    <div className="stats-grid">
                        <div className="stat-card">
                            <span className="stat-label">Total Deposited</span>
                            <span className="stat-value">${stats.financials.totalDeposited.toLocaleString()}</span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Total Withdrawn</span>
                            <span className="stat-value">${stats.financials.totalWithdrawn.toLocaleString()}</span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Net Flow</span>
                            <span className="stat-value">${(stats.financials.totalDeposited - stats.financials.totalWithdrawn).toLocaleString()}</span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Current Balance</span>
                            <span className="stat-value" style={{ color: '#10b981' }}>${stats.financials.currentBalance.toLocaleString()}</span>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'gaming' && (
                <div className="tab-content">
                    <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
                        <div className="stat-card">
                            <span className="stat-label">Total Wagered</span>
                            <span className="stat-value">${stats.gaming.totalWagered.toLocaleString()}</span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Total Won</span>
                            <span className="stat-value">${stats.gaming.totalWon.toLocaleString()}</span>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Favorite Game</span>
                            <span className="stat-value" style={{ color: '#a855f7' }}>{stats.gaming.favoriteGame}</span>
                        </div>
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
