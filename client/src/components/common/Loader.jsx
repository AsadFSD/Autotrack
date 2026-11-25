import React from 'react';

const Loader = ({ size = 'md', color = 'accent', fullScreen = false }) => {
  const sizeMap = {
    sm: '1.5rem',
    md: '3rem',
    lg: '5rem',
  };

  return (
    <div className={`loader-container ${fullScreen ? 'loader-fullscreen' : ''}`}>
      <div 
        className="loader-spinner" 
        style={{
          width: sizeMap[size],
          height: sizeMap[size],
          borderColor: `var(--${color}) transparent transparent transparent`,
        }}
      />
    </div>
  );
};

export default Loader;