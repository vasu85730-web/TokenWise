import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import client from '../api/client.js';

export default function Register() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    const cleanEmail = email.toLowerCase().trim();
    try {
      const res = await client.post('/auth/register', { email: cleanEmail, password });
      const { access_token, user } = res.data;

      // Remember registered account in persistent demo registry
      try {
        const registry = JSON.parse(localStorage.getItem('tw_demo_registry') || '{}');
        registry[cleanEmail] = {
          email: cleanEmail,
          password,
          createdAt: new Date().toISOString(),
        };
        localStorage.setItem('tw_demo_registry', JSON.stringify(registry));
      } catch (e) {
        console.warn('Could not store demo registry', e);
      }

      login(access_token, user);
      navigate('/chat');
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          'Registration failed. Please try again.'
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
            Transparent AI, token by token.
          </h2>
          <p
            style={{
              margin: '0px',
              maxWidth: '38ch',
              color: 'rgb(185, 179, 163)',
              fontSize: '16px',
            }}
          >
            Create an account to start streaming LLMs with real-time wallet debit.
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
            Get started
          </h1>
          <p style={{ margin: '0px 0px 36px', color: 'var(--mu)', fontSize: '15px' }}>
            Create your TokenWise account.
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
            <div style={{ marginBottom: '18px' }}>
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

            <div style={{ marginBottom: '18px' }}>
              <label
                htmlFor="pw"
                style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontSize: '14px',
                  fontWeight: 500,
                }}
              >
                Password
              </label>
              <input
                id="pw"
                className="in"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                autoComplete="new-password"
              />
            </div>

            <div style={{ marginBottom: '28px' }}>
              <label
                htmlFor="cpw"
                style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontSize: '14px',
                  fontWeight: 500,
                }}
              >
                Confirm Password
              </label>
              <input
                id="cpw"
                className="in"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                autoComplete="new-password"
              />
            </div>

            <button className="bt" type="submit" disabled={loading}>
              {loading ? 'Creating account…' : 'Create account'}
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
            Already have an account?{' '}
            <Link
              to="/login"
              style={{
                color: 'var(--ink)',
                fontWeight: 600,
                textDecoration: 'underline',
              }}
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
