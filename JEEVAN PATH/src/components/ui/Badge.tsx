import React from 'react';

export interface BadgeProps {
  variant?: 'blue' | 'sage' | 'coral' | 'neutral';
  children: React.ReactNode;
}

export const Badge: React.FC<BadgeProps> = ({ variant = 'blue', children }) => {
  return <span className={`badge badge--${variant}`}>{children}</span>;
};
