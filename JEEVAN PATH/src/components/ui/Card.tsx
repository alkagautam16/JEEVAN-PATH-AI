import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  padded?: 'none' | 'md' | 'lg';
}

export const Card: React.FC<CardProps> = ({
  interactive = false,
  padded = 'none',
  className = '',
  children,
  ...rest
}) => {
  const classes = [
    'card',
    interactive ? 'card--interactive' : '',
    padded === 'md' ? 'card--padded' : '',
    padded === 'lg' ? 'card--padded-lg' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
};
