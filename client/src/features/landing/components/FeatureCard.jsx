import React from 'react';

const FeatureCard = ({ title, desc }) => {
  return (
    <div className="feature-card card slide-up">
      <div className="feature-icon" aria-hidden>🔧</div>
      <h3>{title}</h3>
      <p className="muted">{desc}</p>
    </div>
  );
};

export default FeatureCard;
