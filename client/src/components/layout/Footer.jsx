import React from 'react';

const Footer = () => {
  return (
    <footer className="site-footer card" style={{ marginTop: '3rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <strong>AutoTrack</strong>
          <div className="muted">This Project is Still a Prototype for display Purposes.</div>
        </div>
        <div className="muted">© {new Date().getFullYear()} AutoTrack</div>
      </div>
    </footer>
  );
};

export default Footer;
