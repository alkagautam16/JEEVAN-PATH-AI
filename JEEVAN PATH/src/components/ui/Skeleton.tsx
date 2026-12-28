import React from 'react';

export const SkeletonCard: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <div className="card card--padded stack-sm" aria-busy="true" aria-label="Loading content">
    <div className="skeleton skeleton--title" />
    {Array.from({ length: lines }).map((_, idx) => (
      <div
        key={idx}
        className="skeleton skeleton--line"
        style={{ width: idx === lines - 1 ? '62%' : '100%' }}
      />
    ))}
  </div>
);

export const SkeletonGrid: React.FC<{ count?: number; columns?: 2 | 3 }> = ({
  count = 3,
  columns = 3,
}) => (
  <div className={columns === 2 ? 'grid-2' : 'grid-3'}>
    {Array.from({ length: count }).map((_, idx) => (
      <SkeletonCard key={idx} />
    ))}
  </div>
);
