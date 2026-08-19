import React from 'react';
import useTheme from '../hooks/useTheme';

const AppWrapper = ({ children }) => {
  useTheme();

  return (
    <div className="app-root">
      {children}
    </div>
  );
};

export default AppWrapper;
