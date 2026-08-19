import React from 'react';
import useTheme from '../../hooks/useTheme';

const ThemeToggle = () => {
  const { theme, toggle } = useTheme();

  return (
    <button
      aria-label="Toggle theme"
      className={`theme-toggle btn`}
      onClick={toggle}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
    >
      {theme === 'dark' ? '🌙' : '☀️'}
    </button>
  );
};

export default ThemeToggle;
