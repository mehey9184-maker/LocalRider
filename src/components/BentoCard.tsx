import * as React from 'react';
import { cn } from '../lib/utils';

export interface BentoCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  glow?: boolean;
}

export const BentoCard = React.memo(({ children, className, glow = false, ...props }: BentoCardProps) => (
  <div 
    {...props} 
    className={cn(
      "bg-rider-surface border border-rider-outline/80 rounded-2xl xs:rounded-3xl p-3.5 xs:p-4.5 sm:p-6 relative overflow-hidden group transition-all duration-300",
      glow && "border-rider-action/35 shadow-sm bg-rider-surface",
      className
    )}
  >
    <div className="relative z-10">{children}</div>
  </div>
));

BentoCard.displayName = 'BentoCard';
