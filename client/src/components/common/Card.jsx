import React from 'react';

const Card = ({ children, className = '', padding = true, ...props }) => {
  const baseClass = `rounded-xl bg-white border border-slate-200/90 shadow-2xs transition-all ${padding ? 'p-5 sm:p-6' : ''}`;

  return (
    <div
      className={`${baseClass} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export default Card;