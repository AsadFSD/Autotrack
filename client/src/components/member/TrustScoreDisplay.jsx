import React from 'react';
import './TrustScoreDisplay.css';

/**
 * TrustScoreDisplay - Shows member trust score with visual indicator and category badge
 * 
 * Props:
 * - score: number (0-1.0 internally, displayed as 0-100%)
 * - size: 'sm' | 'md' | 'lg' (default: 'md')
 * - showCategory: boolean (default: true) - show Red/Yellow/Green category
 * - showPercentage: boolean (default: true)
 * - compact: boolean (default: false) - hide label
 */
export default function TrustScoreDisplay({
  score = 0,
  size = 'md',
  showCategory = true,
  showPercentage = true,
  compact = false,
}) {
  // Validate score is 0-1 range
  const validScore = Math.min(Math.max(score || 0, 0), 1);
  const percentage = Math.round(validScore * 100);

  // Determine category and color
  let category, color, bgColor;
  if (percentage >= 70) {
    category = 'Green';
    color = '#059669';
    bgColor = 'rgba(5, 150, 105, 0.1)';
  } else if (percentage >= 40) {
    category = 'Yellow';
    color = '#d97706';
    bgColor = 'rgba(217, 119, 6, 0.1)';
  } else {
    category = 'Red';
    color = '#dc2626';
    bgColor = 'rgba(220, 38, 38, 0.1)';
  }

  // Size configurations
  const sizeConfig = {
    sm: { containerSize: 32, fontSize: 11, badgeSize: 6 },
    md: { containerSize: 48, fontSize: 13, badgeSize: 8 },
    lg: { containerSize: 64, fontSize: 14, badgeSize: 10 },
  };
  const config = sizeConfig[size] || sizeConfig.md;

  return (
    <div
      className="trust-score-display"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: size === 'sm' ? '0.5rem' : '0.75rem',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: config.containerSize,
          height: config.containerSize,
          flexShrink: 0,
        }}
      >
        <svg
          width={config.containerSize}
          height={config.containerSize}
          style={{ transform: 'rotate(-90deg)' }}
        >
          <circle
            cx={config.containerSize / 2}
            cy={config.containerSize / 2}
            r={(config.containerSize / 2) - 2}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="2"
          />
          <circle
            cx={config.containerSize / 2}
            cy={config.containerSize / 2}
            r={(config.containerSize / 2) - 2}
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeDasharray={`${validScore * Math.PI * (config.containerSize - 4)} ${Math.PI * (config.containerSize - 4)}`}
            style={{ transition: 'stroke-dasharray 0.3s ease' }}
          />
        </svg>

        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
          }}
        >
          {showPercentage && (
            <div style={{ fontSize: config.fontSize, fontWeight: 700, color }}>
              {percentage}%
            </div>
          )}
        </div>

        {showCategory && (
          <div
            style={{
              position: 'absolute',
              bottom: -4,
              right: -4,
              width: config.badgeSize * 2,
              height: config.badgeSize * 2,
              borderRadius: '50%',
              background: color,
              border: '2px solid white',
              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
            }}
          />
        )}
      </div>

      {!compact && (
        <div>
          <div style={{ fontSize: size === 'sm' ? 12 : 13, fontWeight: 600, color: '#0f172a' }}>
            Trust Score
          </div>
          {showCategory && (
            <div
              style={{
                fontSize: size === 'sm' ? 11 : 12,
                fontWeight: 600,
                color,
                background: bgColor,
                padding: '2px 8px',
                borderRadius: 4,
                display: 'inline-block',
                marginTop: 2,
              }}
            >
              {category}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
