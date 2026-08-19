import React from 'react';

const FadeIn = ({ children, className = '', style = {} }) => (
  <div className={`animate-fade ${className}`} style={style}>
    {children}
  </div>
);

export default FadeIn;
