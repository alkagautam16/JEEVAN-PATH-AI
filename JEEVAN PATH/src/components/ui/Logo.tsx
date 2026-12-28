import React from 'react';
import { Link } from 'react-router-dom';

interface LogoProps {
  inverted?: boolean;
  showTagline?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ inverted = false, showTagline = true }) => {
  return (
    <Link to="/" className="brand-logo" aria-label="JEEVAN PATH AI Home">
      <span
        className="brand-logo__mark"
        style={
          inverted
            ? { backgroundColor: '#FAFAF7', color: '#244B68' }
            : undefined
        }
        aria-hidden="true"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 4.5V19.5M4.5 12H19.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="17.5" cy="6.5" r="2.5" fill="#8DAA91" />
        </svg>
      </span>
      <span className="brand-logo__text">
        <span
          className="brand-logo__name"
          style={inverted ? { color: '#FAFAF7' } : undefined}
        >
          JEEVAN PATH{' '}
          <span
            className="brand-logo__ai"
            style={inverted ? { color: '#8DAA91' } : undefined}
          >
            AI
          </span>
        </span>
        {showTagline && (
          <span
            className="brand-logo__tagline"
            style={inverted ? { color: '#B7C0C7' } : undefined}
          >
            Smart Healthcare Navigation
          </span>
        )}
      </span>
    </Link>
  );
};
