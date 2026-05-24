import React, { useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { STRIPE_PK } from '../config/env';

// Initialize Stripe outside of component
const stripePromise = STRIPE_PK ? loadStripe(STRIPE_PK) : null;

const getApiErrorMessage = (error, fallback) =>
  error?.response?.data?.error?.message || error?.response?.data?.error || error?.message || fallback;

const createIdempotencyKey = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `deposit-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const CheckoutForm = ({ onSuccess }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [amount, setAmount] = useState(10);
  const [error, setError] = useState(null);
  const [processing, setProcessing] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!stripe || !elements) return;
    if (!amount || Number(amount) <= 0) {
      setError('Enter a valid deposit amount');
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      const idempotencyKey = createIdempotencyKey();

      // 1. Create Payment Intent
      const { data: { clientSecret } } = await api.post('/wallet/deposit-intent', { amount: Number(amount), idempotencyKey });

      // 2. Confirm Card Payment
      const result = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: elements.getElement(CardElement),
        }
      });

      if (result.error) {
        setError(result.error.message);
        setProcessing(false);
      } else {
        if (result.paymentIntent.status === 'succeeded') {
          // 3. Confirm on Backend (Verify & Update Balance)
          await api.post('/wallet/confirm-deposit', { paymentIntentId: result.paymentIntent.id });
          onSuccess(amount);
          setProcessing(false);
        }
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Deposit failed'));
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ width: '100%', maxWidth: '400px' }}>
      <div style={{ marginBottom: '20px' }}>
        <label style={{ display: 'block', marginBottom: '8px' }}>Deposit Amount ($)</label>
        <input 
          type="number" 
          value={amount} 
          onChange={(e) => {
              const val = e.target.value;
              setAmount(val === '' ? '' : Number(val));
          }}
          onBlur={() => {
              if (amount === '' || Number(amount) < 1) setAmount(1);
          }}
          className="input"
          min="1"
        />
      </div>
      
      <div style={{ 
          padding: '16px', 
          background: 'white', 
          borderRadius: '8px',
          marginBottom: '20px' 
      }}>
        <CardElement options={{
            style: {
                base: {
                    fontSize: '16px',
                    color: '#424770',
                    '::placeholder': { color: '#aab7c4' },
                },
                invalid: { color: '#9e2146' },
            },
        }}/>
      </div>

      {error && <div style={{ color: 'var(--danger)', marginBottom: '16px' }}>{error}</div>}

      <button 
        type="submit" 
        disabled={!stripe || processing}
        className="btn btn-primary"
        style={{ width: '100%' }}
      >
        {processing ? 'Processing...' : `Pay $${amount}`}
      </button>
    </form>
  );
};

const Wallet = () => {
  const { user, refreshUser } = useAuth();
  const [message, setMessage] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');

  const handleDepositSuccess = async (amount) => {
      setMessage(`Successfully deposited $${amount}!`);
      await refreshUser();
      setTimeout(() => setMessage(''), 3000);
  };

  const handleWithdraw = async () => {
      try {
      await api.post('/wallet/transaction', {
          amount: Number(withdrawAmount),
          type: 'WITHDRAW'
      });
      await refreshUser();
      setMessage(`Withdrawal of $${withdrawAmount} processed!`);
      setWithdrawAmount('');
      setTimeout(() => setMessage(''), 3000);
      } catch (error) {
          setMessage(`Error: ${getApiErrorMessage(error, 'Failed')}`);
      }
  };

  return (
    <div className="container animate-fade-in" style={{ padding: '40px 20px', maxWidth: '1200px', margin: '0 auto' }}>
      <h1 style={{ marginBottom: '40px', textAlign: 'center', fontSize: '2.5rem' }}>
          My <span style={{ color: 'var(--accent-primary)' }}>Wallet</span>
      </h1>

      {!stripePromise && (
        <div className="card" style={{ marginBottom: '20px', border: '1px solid var(--danger)', color: 'var(--danger)' }}>
          <strong>Stripe publishable key missing.</strong> Set VITE_STRIPE_PK in client/.env to enable deposits.
        </div>
      )}
      
      {/* Balance Card */}
      <div className="card" style={{ 
          marginBottom: '40px', 
          background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
          textAlign: 'center',
          padding: '40px'
      }}>
          <div style={{ fontSize: '1rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '10px' }}>Total Balance</div>
          <div style={{ fontSize: '4rem', fontWeight: 'bold', color: 'white', textShadow: '0 0 20px rgba(255,255,255,0.2)' }}>
              ${user?.balance?.toLocaleString()}
          </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '40px' }}>
          
          {/* Deposit Section - Professional Style */}
          <div className="card" style={{ height: 'fit-content' }}>
              <h2 style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '1.5rem' }}>💳</span> Deposit Funds
              </h2>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <label style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Select Amount</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                      {[10, 25, 50, 100, 250, 500].map(val => (
                          <button 
                            key={val}
                            onClick={() => {
                                // Find the input and set it logic handled by CheckoutForm usually, 
                                // but here we are outside. We'll pass it down or just keep it simple.
                                // Actually CheckoutForm holds state. Let's move amount state UP if needed, 
                                // or just let user type. For now, let's keep CheckoutForm self-contained 
                                // or refactor. To save time, we will render CheckoutForm directly.
                            }}
                            className="btn"
                            style={{ 
                                background: 'rgba(255,255,255,0.05)', 
                                border: '1px solid rgba(255,255,255,0.1)' 
                            }}
                            // This button does nothing visually right now because logic is inside Form. 
                            // Let's just keep the form simple for now.
                            disabled
                          >${val}</button>
                      ))}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#555', textAlign: 'center' }}>(Quick select coming soon)</div>

                  {stripePromise ? (
                    <Elements stripe={stripePromise}>
                        <CheckoutForm onSuccess={handleDepositSuccess} />
                    </Elements>
                  ) : (
                    <div style={{ padding: '16px', border: '1px solid var(--danger)', borderRadius: '8px', color: 'var(--danger)' }}>
                      Deposits disabled until Stripe key is configured.
                    </div>
                  )}
              </div>
          </div>

          {/* Withdraw Section */}
          <div className="card" style={{ height: 'fit-content', border: '1px solid rgba(255, 165, 0, 0.2)' }}>
              <h2 style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--warning)' }}>
                  <span style={{ fontSize: '1.5rem' }}>🏦</span> Withdraw
              </h2>
              
              <div style={{ padding: '20px', background: 'rgba(255, 165, 0, 0.05)', borderRadius: '8px', marginBottom: '20px' }}>
                  <div style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '5px' }}>Available for Withdrawal</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: 'var(--warning)' }}>${user?.balance?.toLocaleString()}</div>
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '8px', color: '#94a3b8' }}>Amount to Withdraw</label>
                <input 
                  type="number" 
                  value={withdrawAmount} 
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="input"
                  min="1"
                  placeholder="0.00"
                  style={{ fontSize: '1.2rem', padding: '15px' }}
                />
              </div>

              <button 
                onClick={handleWithdraw}
                className="btn"
                style={{ 
                    width: '100%', 
                    background: 'transparent', 
                    border: '2px solid var(--warning)', 
                    color: 'var(--warning)',
                    padding: '15px',
                    fontWeight: 'bold',
                    cursor: (!withdrawAmount || Number(withdrawAmount) > user?.balance) ? 'not-allowed' : 'pointer',
                    opacity: (!withdrawAmount || Number(withdrawAmount) > user?.balance) ? 0.5 : 1
                }}
                disabled={!withdrawAmount || Number(withdrawAmount) > user?.balance}
              >
                  REQUEST PAYOUT
              </button>
              
              <p style={{ marginTop: '20px', fontSize: '0.8rem', color: '#666', textAlign: 'center' }}>
                  * Instant withdrawals are processed to your original payment method.
              </p>
          </div>
      </div>

      {message && (
          <div className="animate-slide-up" style={{ 
              position: 'fixed',
              bottom: '40px',
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '16px 32px', 
              background: '#0f172a', 
              border: '1px solid var(--accent-primary)',
              borderRadius: '50px',
              fontSize: '1.1rem',
              color: 'white',
              boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
              zIndex: 1000,
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
          }}>
              ✅ {message}
          </div>
      )}
    </div>
  );
};

export default Wallet;
