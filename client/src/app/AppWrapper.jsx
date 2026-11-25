import React from 'react';
import { useScrollReveal } from '../hooks/useScrollReveal';

const AppWrapper = ({ children }) => {
  useScrollReveal();

  return (
    <div className="app-root">
      {children}
    </div>
  );
};

export default AppWrapper;
