import React from 'react';

export const SkeletonTable: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="bg-white border border-dc-border rounded-xl p-4 space-y-3">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-10 bg-dc-surface animate-pulse rounded-lg" />
    ))}
  </div>
);
