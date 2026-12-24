import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../lib/utils';
import type { DeliveryStatus } from '../types';

interface StatusBadgeProps {
  status: DeliveryStatus;
}

const styles: Record<DeliveryStatus, string> = {
  finding_rider: 'bg-orange-500/10 text-orange-300 border-orange-500/30',
  rider_assigned: 'bg-blue-500/10 text-blue-300 border-blue-500/30',
  picked_up: 'bg-purple-500/10 text-purple-300 border-purple-500/30',
  delivering: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  delivered: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  cancelled: 'bg-red-500/10 text-red-300 border-red-500/30',
  none: 'bg-zinc-800 text-zinc-300 border-zinc-700',
};
const labels: Record<DeliveryStatus, string> = {
  finding_rider: 'Finding rider',
  rider_assigned: 'Rider assigned',
  picked_up: 'Picked up',
  delivering: 'Delivering',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  none: 'Not assigned',
};

export const StatusBadge = React.memo(({ status }: StatusBadgeProps) => {
  const reduceMotion = useReducedMotion();
  return (
    <motion.span
      key={status}
      initial={reduceMotion ? false : { opacity: 0.75 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.28 }}
      className={cn('inline-flex max-w-full min-h-6 items-center text-xs font-semibold leading-4 px-2 py-1 rounded-full border break-words', styles[status] || styles.none)}
    >
      {labels[status] || 'Status unavailable'}
    </motion.span>
  );
});

StatusBadge.displayName = 'StatusBadge';
