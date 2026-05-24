import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Slots from './pages/Slots';
import Blackjack from './pages/Blackjack';
import Roulette from './pages/Roulette';
import Wallet from './pages/Wallet';
import BalatroSpin from './pages/BalatroSpin';
import Mines from './pages/Mines';
import Account from './pages/Account';
import Plinko from './pages/Plinko';
import Crash from './pages/Crash';
import Limbo from './pages/Limbo';
import HiLo from './pages/HiLo';
import VideoPoker from './pages/VideoPoker';
import Wheel from './pages/Wheel';
import Tower from './pages/Tower';
import Keno from './pages/Keno';
import Dice from './pages/Dice';
import ErrorBoundary from './components/ErrorBoundary';
import { useEffect } from 'react';
import Logger from './utils/logger';

const PrivateRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div>Loading...</div>;
  return user ? children : <Navigate to="/login" />;
};

const AppContent = () => {
    const location = useLocation();

    useEffect(() => {
        Logger.page(location.pathname);
    }, [location]);

    useEffect(() => {
        const handleClick = (e) => {
            if (e.target.tagName === 'BUTTON' || e.target.closest('button')) {
                Logger.action('BUTTON_CLICK', { 
                    text: e.target.innerText || e.target.closest('button').innerText,
                    className: e.target.className 
                });
            }
        };
        window.addEventListener('click', handleClick);
        return () => window.removeEventListener('click', handleClick);
    }, []);

    return (
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={
            <PrivateRoute>
              <Dashboard />
            </PrivateRoute>
          } />
          <Route path="/wallet" element={
            <PrivateRoute>
              <Wallet />
            </PrivateRoute>
          } />
          <Route path="/game/slots" element={
            <PrivateRoute>
              <Slots />
            </PrivateRoute>
          } />
          <Route path="/game/blackjack" element={
            <PrivateRoute>
              <Blackjack />
            </PrivateRoute>
          } />
          <Route path="/game/roulette" element={
            <PrivateRoute>
              <Roulette />
            </PrivateRoute>
          } />
          <Route path="/game/balatro-spin" element={
            <PrivateRoute>
              <BalatroSpin />
            </PrivateRoute>
          } />
          <Route path="/game/mines" element={
            <PrivateRoute>
              <Mines />
            </PrivateRoute>
          } />
          <Route path="/game/plinko" element={
            <PrivateRoute>
              <Plinko />
            </PrivateRoute>
          } />
          <Route path="/game/crash" element={
            <PrivateRoute>
              <Crash />
            </PrivateRoute>
          } />
          <Route path="/game/limbo" element={
            <PrivateRoute>
              <Limbo />
            </PrivateRoute>
          } />
          <Route path="/game/hilo" element={
            <PrivateRoute>
              <HiLo />
            </PrivateRoute>
          } />
          <Route path="/game/video-poker" element={
            <PrivateRoute>
              <VideoPoker />
            </PrivateRoute>
          } />
          <Route path="/game/wheel" element={
            <PrivateRoute>
              <Wheel />
            </PrivateRoute>
          } />
          <Route path="/game/tower" element={
            <PrivateRoute>
              <Tower />
            </PrivateRoute>
          } />
          <Route path="/game/keno" element={
            <PrivateRoute>
              <Keno />
            </PrivateRoute>
          } />
          <Route path="/game/dice" element={
            <PrivateRoute>
              <Dice />
            </PrivateRoute>
          } />
          <Route path="/account" element={
            <PrivateRoute>
              <Account />
            </PrivateRoute>
          } />
        </Routes>
    );
};

import ScrollToTop from './components/ScrollToTop';

function App() {
  return (
    <AuthProvider>
      <Router>
        <ScrollToTop />
        <Navbar />
        <ErrorBoundary>
          <AppContent />
        </ErrorBoundary>
      </Router>
    </AuthProvider>
  );
}

export default App;
