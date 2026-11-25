import React from 'react';
import { Link } from 'react-router-dom';

const ErrorPage = ({ error }) => {
  const message = error?.message || 'The page you requested could not be loaded.';

  return (
    <div style={{ padding: '2rem', maxWidth: 800, margin: '2rem auto' }}>
      <h1>Unexpected Application Error!</h1>
      <p style={{ marginTop: '0.5rem' }}>Sorry — something went wrong while loading this page.</p>
      <div style={{ background: 'var(--surface)', padding: '1rem', borderRadius: 8, marginTop: '1rem' }}>
        <strong>Error:</strong>
        <div style={{ marginTop: 8 }}>{message}</div>
      </div>

      <div style={{ marginTop: '1rem', display: 'flex', gap: '0.75rem' }}>
        <Link to="/dashboard">
          <button className="btn btn-secondary">Go to Dashboard</button>
        </Link>
        <Link to="/">
          <button className="btn btn-ghost">Back to Home</button>
        </Link>
      </div>
    </div>
  );
};

export default ErrorPage;
