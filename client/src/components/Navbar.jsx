import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  return (
    <nav style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '16px 40px',
      background: 'rgba(15, 23, 42, 0.8)',
      backdropFilter: 'blur(12px)',
      borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
      position: 'sticky',
      top: 0,
      zIndex: 1000,
      boxShadow: '0 4px 30px rgba(0, 0, 0, 0.1)'
    }}>
      {/* Brand */}
      <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{ fontSize: '2rem' }}>🎲</span>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ color: '#fff', fontSize: '1.2rem', fontWeight: '800', letterSpacing: '1px', lineHeight: '1' }}>CASINO</span>
            <span style={{ color: 'var(--accent-primary)', fontSize: '1.2rem', fontWeight: '800', letterSpacing: '1px', lineHeight: '1' }}>ROYALE</span>
        </div>
      </Link>
      
      {/* Center Nav */}
      <div style={{ display: 'flex', gap: '40px' }}>
          <NavLink to="/" label="Lobby" active={isActive('/')} />
          <NavLink to="/wallet" label="Wallet" active={isActive('/wallet')} />
          <NavLink to="/account" label="Stats" active={isActive('/account')} />
      </div>

      {/* Right User Area */}
      <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
        {user ? (
          <>
            <Link to="/wallet" style={{ textDecoration: 'none' }}>
              <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '12px', 
                  background: 'rgba(0,0,0,0.4)', 
                  padding: '8px 16px', 
                  borderRadius: '12px', 
                  border: '1px solid rgba(255,255,255,0.1)',
                  transition: 'all 0.2s',
                  cursor: 'pointer'
              }}
              onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--success)'}
              onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'}
              >
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: '1.2' }}>
                     <span style={{ color: '#94a3b8', fontSize: '0.75rem', textTransform: 'uppercase' }}>Balance</span>
                     <span style={{ color: 'var(--success)', fontWeight: 'bold', fontSize: '1.1rem' }}>${user.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                </div>
                <div style={{ fontSize: '1.5rem' }}>💰</div>
              </div>
            </Link>
            
            <div style={{ height: '30px', width: '1px', background: 'rgba(255,255,255,0.1)' }}></div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <span style={{ color: '#fff', fontWeight: '500' }}>{user.username}</span>
                <button 
                    onClick={handleLogout} 
                    className="btn" 
                    style={{ 
                        padding: '8px 20px', 
                        fontSize: '0.9rem', 
                        background: 'rgba(255, 59, 48, 0.1)', 
                        color: '#ff3b30',
                        border: '1px solid rgba(255, 59, 48, 0.2)'
                    }}
                >
                    Logout
                </button>
            </div>
          </>
        ) : (
          <>
            <Link to="/login" style={{ textDecoration: 'none' }}>
              <button className="btn btn-secondary">Login</button>
            </Link>
            <Link to="/register" style={{ textDecoration: 'none' }}>
              <button className="btn btn-primary">Register</button>
            </Link>
          </>
        )}
      </div>
    </nav>
  );
};

const NavLink = ({ to, label, active }) => (
    <Link to={to} style={{ textDecoration: 'none', position: 'relative' }}>
        <span style={{ 
            color: active ? '#fff' : '#94a3b8', 
            fontWeight: active ? '600' : '400',
            fontSize: '1rem',
            transition: 'color 0.2s'
        }}>
            {label}
        </span>
        {active && (
            <div style={{ 
                position: 'absolute', 
                bottom: '-25px', 
                left: '0', 
                width: '100%', 
                height: '3px', 
                background: 'var(--accent-primary)',
                boxShadow: '0 -2px 10px var(--accent-primary)'
            }} />
        )}
    </Link>
);

export default Navbar;
