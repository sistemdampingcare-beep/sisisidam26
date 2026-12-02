import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className = '',
  disabled,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed';

  const variants = {
    primary: 'bg-dc-pink-strong hover:bg-[#dc7aa7] text-white focus-visible:ring-dc-pink',
    secondary: 'bg-dc-blue-strong hover:bg-[#5399ce] text-white focus-visible:ring-dc-blue',
    outline: 'bg-white border border-dc-border text-dc-text hover:bg-dc-surface focus-visible:ring-dc-blue',
    danger: 'bg-dc-danger hover:bg-[#c54c57] text-white focus-visible:ring-dc-danger',
    ghost: 'bg-transparent text-dc-text-muted hover:bg-dc-surface hover:text-dc-text',
  };

  const sizes = {
    sm: 'text-xs px-3 py-1.5 min-h-[36px] sm:min-h-[32px]',
    md: 'text-sm px-4 py-2 min-h-[44px] sm:min-h-[38px]',
    lg: 'text-sm px-5 py-2.5 min-h-[44px]',
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : icon}
      {children}
    </button>
  );
};
