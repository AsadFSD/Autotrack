import React from 'react';

const SlideUp = ({ children, className = '', style = {} }) => (
  <div className={`animate-fade-up ${className}`} style={style}>
    {children}
  </div>
);

export default SlideUp;
