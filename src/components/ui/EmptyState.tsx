import React from 'react';
import { Inbox } from 'lucide-react';

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="bg-white border border-dashed border-dc-border rounded-xl p-10 text-center flex flex-col items-center justify-center">
    <div className="w-11 h-11 rounded-full bg-dc-blue-light text-dc-blue-strong flex items-center justify-center mb-3">
      <Inbox className="w-5 h-5" />
    </div>
    <h4 className="text-sm font-semibold text-dc-text">{title}</h4>
    <p className="text-xs text-dc-text-muted mt-1 max-w-sm leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
