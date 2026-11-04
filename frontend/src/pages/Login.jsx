import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import client from '../api/client.js';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const cleanEmail = email.toLowerCase().trim();

    try {
      // 1. Primary backend login attempt
      const res = await client.post('/auth/login', { email: cleanEmail, password });
      const { access_token, user } = res.data;
      login(access_token, user);
      navigate('/chat');
    } catch (err) {
      // 2. Resilient demo auto-rehydration if serverless container recycled
      try {
        const registry = JSON.parse(localStorage.getItem('tw_demo_registry') || '{}');
        const demoAccount = registry[cleanEmail];

        if (demoAccount) {
          if (demoAccount.password !== password) {
            setError('Invalid email or password. Please try again.');
            setLoading(false);
            return;
          }

          // Account was previously registered and password matches!
          // Re-seed account on the active serverless instance
          const regRes = await client.post('/auth/register', { email: cleanEmail, password });
          const { access_token, user } = regRes.data;
          login(access_token, user);
          navigate('/chat');
          return;
        }
      } catch (storageErr) {
        console.warn('Demo registry check failed', storageErr);
      }

      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          'Invalid email or password. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p auth-grid">
      {/* ── Left Dark Panel ── */}
      <div className="pn">
        <Link
          to="/"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            textDecoration: 'none',
            color: 'inherit',
          }}
        >
          <i
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              background: '#E4583A',
              display: 'inline-block',
            }}
          />
          <span className="sf" style={{ fontSize: '28px' }}>
            TokenWise
          </span>
        </Link>

        <div>
          <h2
            className="sf"
            style={{
              margin: '0px 0px 20px',
              fontSize: 'clamp(40px, 5vw, 60px)',
              lineHeight: 1.03,
              letterSpacing: '-0.02em',
              maxWidth: '12ch',
              textWrap: 'balance',
            }}
          >
            Every token, accounted for.
          </h2>
          <p
            style={{
              margin: '0px',
              maxWidth: '38ch',
              color: 'rgb(185, 179, 163)',
              fontSize: '16px',
            }}
          >
            Sign in to see your balance, usage and itemised statements.
          </p>
        </div>
      </div>

      {/* ── Right Form Panel ── */}
      <div className="fm">
        <div style={{ width: '100%', maxWidth: '380px' }}>
          <h1
            className="sf"
            style={{
              margin: '0px 0px 8px',
              fontSize: '44px',
              lineHeight: 1.05,
              letterSpacing: '-0.015em',
            }}
          >
            Welcome back
          </h1>
          <p style={{ margin: '0px 0px 36px', color: 'var(--mu)', fontSize: '15px' }}>
            Sign in to your TokenWise account.
          </p>

          {error && (
            <div
              style={{
                marginBottom: '20px',
                padding: '10px 14px',
                borderRadius: '8px',
                background: '#FDF2F0',
                border: '1px solid #F5C6CB',
                color: 'var(--ac)',
                fontSize: '14px',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: '20px' }}>
              <label
                htmlFor="em"
                style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontSize: '14px',
                  fontWeight: 500,
                }}
              >
                Email
              </label>
              <input
                id="em"
                className="in"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                autoComplete="email"
              />
            </div>

            <div style={{ marginBottom: '28px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  marginBottom: '8px',
                }}
              >
                <label
                  htmlFor="pw"
                  style={{
                    margin: 0,
                    fontSize: '14px',
                    fontWeight: 500,
                  }}
                >
                  Password
                </label>
                <span
                  style={{
                    fontSize: '13px',
                    color: 'var(--mu)',
                    cursor: 'pointer',
                  }}
                  title="Password reset via support"
                >
                  Forgot password?
                </span>
              </div>
              <input
                id="pw"
                className="in"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
              />
            </div>

            <button className="bt" type="submit" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p
            style={{
              margin: '28px 0px 0px',
              textAlign: 'center',
              color: 'var(--mu)',
              fontSize: '15px',
            }}
          >
            New to TokenWise?{' '}
            <Link
              to="/register"
              style={{
                color: 'var(--ink)',
                fontWeight: 600,
                textDecoration: 'underline',
              }}
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
