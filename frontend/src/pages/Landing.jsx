import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="p">
      {/* ── Navbar ── */}
      <div
        className="w"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: '72px',
        }}
      >
        <Link to="/" style={{ textDecoration: 'none', color: 'inherit' }}>
          <span className="sf" style={{ fontSize: '28px' }}>
            TokenWise
          </span>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
          {user ? (
            <Link
              to="/chat"
              className="b"
              style={{ height: '40px', padding: '0px 18px' }}
            >
              Open Chat
            </Link>
          ) : (
            <>
              <Link to="/login" style={{ fontSize: '15px', fontWeight: 500 }}>
                Sign in
              </Link>
              <Link
                to="/register"
                className="b"
                style={{ height: '40px', padding: '0px 18px', fontSize: '15px' }}
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </div>

      {/* ── Hero ── */}
      <div
        className="w"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: '64px',
          alignItems: 'center',
          paddingTop: '88px',
          paddingBottom: '96px',
        }}
      >
        <div>
          <h1
            className="sf"
            style={{
              margin: '0px',
              fontSize: 'clamp(44px, 6vw, 76px)',
              lineHeight: 1.02,
              letterSpacing: '-0.02em',
              textWrap: 'balance',
            }}
          >
            Pay for the tokens you use. Nothing else.
          </h1>
          <p
            style={{
              margin: '28px 0px 0px',
              maxWidth: '46ch',
              fontSize: '19px',
              color: 'var(--mu)',
            }}
          >
            TokenWise bills every request by the token, so your cost follows your
            usage. No subscription, no seats, no unused bundle.
          </p>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '24px',
              marginTop: '36px',
            }}
          >
            <Link to={user ? '/chat' : '/register'} className="b">
              {user ? 'Go to Chat' : 'Get started'}
            </Link>
            {!user && (
              <Link to="/login" style={{ fontSize: '16px', fontWeight: 500 }}>
                Sign in
              </Link>
            )}
          </div>
        </div>

        {/* ── Live Statement Card ── */}
        <div className="rc">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingBottom: '16px',
            }}
          >
            <span style={{ fontWeight: 600 }}>Usage statement</span>
            <span
              className="mn"
              style={{
                fontSize: '12px',
                color: 'var(--mu)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <i
                className="d"
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: 'var(--ac)',
                  display: 'inline-block',
                }}
              />
              LIVE
            </span>
          </div>

          <div className="r">
            <span style={{ color: 'var(--mu)' }}>Prompt tokens</span>
            <span className="mn">1,284,300</span>
          </div>
          <div className="r">
            <span style={{ color: 'var(--mu)' }}>Completion tokens</span>
            <span className="mn">412,850</span>
          </div>
          <div className="r">
            <span style={{ fontWeight: 600 }}>Total tokens</span>
            <span className="mn" style={{ fontWeight: 500 }}>
              1,697,150
            </span>
          </div>
          <div className="r" style={{ alignItems: 'baseline' }}>
            <span style={{ fontWeight: 600 }}>Billed this period</span>
            <span
              className="mn"
              style={{ fontSize: '36px', letterSpacing: '-0.02em' }}
            >
              $21.40
            </span>
          </div>
          <div
            className="mn"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '12px',
              color: 'var(--mu)',
              marginTop: '12px',
            }}
          >
            <span>Wallet remaining</span>
            <span>62%</span>
          </div>
          <div
            style={{
              height: '8px',
              borderRadius: '4px',
              background: 'var(--ln)',
              marginTop: '8px',
              overflow: 'hidden',
            }}
          >
            <div
              className="f"
              style={{
                height: '100%',
                background: 'var(--ink)',
                borderRadius: '4px',
              }}
            />
          </div>
          <p
            style={{
              margin: '20px 0px 0px',
              fontSize: '12px',
              color: 'var(--mu)',
            }}
          >
            Sample statement with illustrative figures.
          </p>
        </div>
      </div>

      {/* ── Feature Ledger Rows ── */}
      <div style={{ borderTop: '1px solid var(--ln)' }}>
        <div className="w" style={{ paddingTop: '80px', paddingBottom: '80px' }}>
          <h2
            className="sf"
            style={{
              margin: '0px 0px 48px',
              fontSize: 'clamp(34px, 4.4vw, 52px)',
              lineHeight: 1.08,
              letterSpacing: '-0.015em',
              maxWidth: '18ch',
              textWrap: 'balance',
            }}
          >
            A bill you can read line by line.
          </h2>
          <div className="lr">
            <strong>Top up any amount</strong>
            <span>
              Add credit to your wallet in whatever size suits you. There is no plan to pick.
            </span>
          </div>
          <div className="lr">
            <strong>Every request metered</strong>
            <span>
              Usage is counted per token, for prompts and completions alike.
            </span>
          </div>
          <div className="lr" style={{ borderBottom: '1px solid var(--ln)' }}>
            <strong>Itemised, never rounded up</strong>
            <span>
              See what each request cost, so the total never needs explaining.
            </span>
          </div>
        </div>
      </div>

      {/* ── Footer Banner ── */}
      <div style={{ background: 'var(--ink)', color: 'var(--bg)' }}>
        <div className="w" style={{ paddingTop: '88px', paddingBottom: '40px' }}>
          <h2
            className="sf"
            style={{
              margin: '0px 0px 32px',
              fontSize: 'clamp(38px, 5vw, 60px)',
              lineHeight: 1.05,
              letterSpacing: '-0.02em',
            }}
          >
            Start with a single request.
          </h2>
          <Link
            to={user ? '/chat' : '/register'}
            className="b"
            style={{ background: 'var(--bg)', color: 'var(--ink)' }}
          >
            {user ? 'Open Chat' : 'Get started'}
          </Link>
          <p
            style={{
              margin: '72px 0px 0px',
              fontSize: '13px',
              color: 'rgb(185, 179, 163)',
            }}
          >
            © TokenWise
          </p>
        </div>
      </div>
    </div>
  );
}
