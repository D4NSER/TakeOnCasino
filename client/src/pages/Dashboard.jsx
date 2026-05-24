import React from 'react';
import { Link } from 'react-router-dom';

const GameCard = ({ title, description, path, icon, color, gradient }) => (
  <Link to={path} style={{ textDecoration: 'none', display: 'block' }}>
    <div className="feature-card" style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center', 
      justifyContent: 'center',
      textAlign: 'center',
      transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
      cursor: 'pointer',
      position: 'relative',
      overflow: 'hidden',
      background: 'rgba(30, 41, 59, 0.5)',
      borderRadius: '24px',
      border: '1px solid rgba(255, 255, 255, 0.05)',
      padding: '30px 20px',
      minHeight: '320px'
    }}
    onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-8px) scale(1.02)';
        e.currentTarget.style.borderColor = color;
        e.currentTarget.style.boxShadow = `0 20px 40px -20px ${color}80`;
        e.currentTarget.querySelector('.card-icon').style.transform = 'scale(1.1) rotate(5deg)';
    }}
    onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0) scale(1)';
        e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.05)';
        e.currentTarget.style.boxShadow = 'none';
        e.currentTarget.querySelector('.card-icon').style.transform = 'scale(1) rotate(0deg)';
    }}
    >
      <div 
        className="card-bg-glow" 
        style={{ 
            position: 'absolute', 
            top: 0, 
            left: 0, 
            width: '100%', 
            height: '100%', 
            background: gradient, 
            opacity: 0.1, 
            zIndex: 0 
        }} 
      />
      
      <div className="card-icon" style={{ fontSize: '4rem', marginBottom: '20px', zIndex: 1, transition: 'transform 0.5s' }}>
        {icon}
      </div>
      
      <h3 style={{ margin: '0 0 10px 0', color: '#fff', fontSize: '1.5rem', zIndex: 1, fontWeight: '700' }}>
        {title}
      </h3>
      
      <p style={{ margin: 0, color: '#94a3b8', fontSize: '1rem', zIndex: 1 }}>
        {description}
      </p>

      <div style={{
          marginTop: '20px',
          padding: '6px 20px',
          borderRadius: '50px',
          background: 'rgba(255,255,255,0.05)',
          color: color,
          fontWeight: '600',
          fontSize: '0.85rem',
          border: '1px solid rgba(255,255,255,0.1)',
          zIndex: 1
      }}>
          PLAY NOW
      </div>
    </div>
  </Link>
);

const Dashboard = () => {
  return (
    <div className="container animate-fade-in" style={{ padding: '0 0 60px 0', maxWidth: '1400px', margin: '0 auto' }}>
      
      {/* Hero Section */}
      <div style={{ 
          margin: '40px 20px', 
          padding: '60px', 
          borderRadius: '32px', 
          background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          boxShadow: '0 20px 50px -20px rgba(0, 0, 0, 0.5)'
      }}>
          {/* Animated Background Elements */}
          <div style={{ position: 'absolute', top: '-100px', left: '-100px', width: '300px', height: '300px', background: 'radial-gradient(circle, rgba(59,130,246,0.3) 0%, transparent 70%)', borderRadius: '50%', filter: 'blur(50px)' }}></div>
          <div style={{ position: 'absolute', bottom: '-100px', right: '-100px', width: '400px', height: '400px', background: 'radial-gradient(circle, rgba(124,58,237,0.3) 0%, transparent 70%)', borderRadius: '50%', filter: 'blur(60px)' }}></div>

          <span style={{ 
              color: '#3b82f6', 
              fontWeight: 'bold', 
              letterSpacing: '2px', 
              marginBottom: '16px', 
              background: 'rgba(59,130,246,0.1)', 
              padding: '6px 16px', 
              borderRadius: '20px', 
              border: '1px solid rgba(59,130,246,0.2)'
          }}>
              FEATURED GAME
          </span>
          
          <h1 style={{ fontSize: '4.5rem', fontWeight: '900', margin: '0 0 20px 0', background: 'linear-gradient(to right, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              BALATRO SPIN
          </h1>
          
          <p style={{ fontSize: '1.4rem', color: '#cbd5e1', maxWidth: '600px', marginBottom: '40px', lineHeight: '1.6' }}>
              Experience the chaos of our newest 6x6 Cluster Pay slot. Find rare Joker Powerups and multiply your wins!
          </p>

          <Link to="/game/balatro-spin" style={{ textDecoration: 'none' }}>
              <button className="btn" style={{ 
                  padding: '16px 48px', 
                  fontSize: '1.2rem', 
                  background: '#3b82f6', 
                  color: 'white',
                  borderRadius: '12px',
                  boxShadow: '0 10px 30px rgba(59, 130, 246, 0.4)',
                  border: 'none',
                  fontWeight: 'bold',
                  transform: 'scale(1)',
                  transition: 'transform 0.2s'
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.05)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
              >
                  PLAY NOW ►
              </button>
          </Link>
      </div>
      
      {/* Game Grid */}
      <div style={{ padding: '0 20px' }}>
          <h2 style={{ fontSize: '2rem', marginBottom: '30px', fontWeight: 'bold' }}>All Games</h2>
          <div style={{ 
            display: 'flex',
            flexWrap: 'wrap',
            gap: '80px',
            justifyContent: 'center',
            paddingTop: '20px'
          }}>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard 
                title="Classic Slots" 
                description="Retro fruit machine action." 
                path="/game/slots" 
                icon="🎰" 
                color="#fbbf24"
                gradient="radial-gradient(circle at top right, #fbbf24, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard 
                title="Balatro Spin" 
                description="6x6 Grid & Powerups." 
                path="/game/balatro-spin" 
                icon="🃏" 
                color="#3b82f6"
                gradient="radial-gradient(circle at top right, #3b82f6, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard 
                title="Blackjack" 
                description="Strategic card duels." 
                path="/game/blackjack" 
                icon="♠️" 
                color="#10b981"
                gradient="radial-gradient(circle at top right, #10b981, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard 
                title="Roulette" 
                description="Classic European wheel." 
                path="/game/roulette" 
                icon="🎡" 
                color="#ef4444" 
                gradient="radial-gradient(circle at top right, #ef4444, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard 
                title="Mines" 
                description="Pick safe tiles. Gain profit." 
                path="/game/mines" 
                icon="💣" 
                color="#06b6d4"
                gradient="radial-gradient(circle at top right, #06b6d4, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard 
                title="Plinko" 
                description="High-stakes pin pyramid." 
                path="/game/plinko" 
                icon="🔴" 
                color="#ef4444"
                gradient="radial-gradient(circle at top right, #ef4444, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard 
                title="Crash" 
                description="Cash out before the crash!" 
                path="/game/crash" 
                icon="📈" 
                color="#22c55e"
                gradient="radial-gradient(circle at top right, #22c55e, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard 
                title="Limbo" 
                description="Set your target, hit the roll." 
                path="/game/limbo" 
                icon="🎯" 
                color="#f97316"
                gradient="radial-gradient(circle at top right, #f97316, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard 
                title="Hi-Lo" 
                description="Higher or Lower card game." 
                path="/game/hilo" 
                icon="🃏" 
                color="#a855f7"
                gradient="radial-gradient(circle at top right, #a855f7, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard
                title="Video Poker"
                description="Jacks or Better — hold, draw, win."
                path="/game/video-poker"
                icon="🂡"
                color="#a78bfa"
                gradient="radial-gradient(circle at top right, #a78bfa, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard
                title="Wheel of Fortune"
                description="Spin the wheel, hit big multipliers."
                path="/game/wheel"
                icon="🎡"
                color="#fbbf24"
                gradient="radial-gradient(circle at top right, #fbbf24, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard
                title="Tower"
                description="Climb floors, dodge traps, cash out."
                path="/game/tower"
                icon="🏗️"
                color="#10b981"
                gradient="radial-gradient(circle at top right, #10b981, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard
                title="Keno"
                description="Pick your lucky numbers and win."
                path="/game/keno"
                icon="🎱"
                color="#3b82f6"
                gradient="radial-gradient(circle at top right, #3b82f6, transparent)"
              />
            </div>
            <div style={{ minWidth: '300px', flex: '1 1 300px', maxWidth: '400px' }}>
              <GameCard
                title="Dice"
                description="Roll two dice, bet on the outcome."
                path="/game/dice"
                icon="🎲"
                color="#ef4444"
                gradient="radial-gradient(circle at top right, #ef4444, transparent)"
              />
            </div>
          </div>
      </div>
    </div>
  );
};

export default Dashboard;
