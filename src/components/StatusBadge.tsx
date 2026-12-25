import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../lib/utils';
import { Clock, ClipboardCheck, PackageCheck, Navigation, CheckCircle2, XCircle, CircleMinus } from 'lucide-react';
import type { DeliveryStatus } from '../types';

interface StatusBadgeProps {
  status: DeliveryStatus;
}

const styles: Record<DeliveryStatus, string> = {
  finding_rider: 'bg-rider-warning-bg text-rider-warning border-rider-warning/30',
  rider_assigned: 'bg-rider-info-bg text-rider-info border-rider-info/30',
  picked_up: 'bg-rider-info-bg text-rider-info border-rider-info/30',
  delivering: 'bg-rider-warning-bg text-rider-warning border-rider-warning/30',
  delivered: 'bg-rider-positive-bg text-rider-positive border-rider-positive/30',
  cancelled: 'bg-rider-negative-bg text-rider-negative border-rider-negative/30',
  none: 'bg-rider-raised text-rider-secondary border-rider-outline',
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

const icons = { finding_rider: Clock, rider_assigned: ClipboardCheck, picked_up: PackageCheck, delivering: Navigation, delivered: CheckCircle2, cancelled: XCircle, none: CircleMinus };

export const StatusBadge = React.memo(({ status }: StatusBadgeProps) => {
  const reduceMotion = useReducedMotion();
  const Icon = icons[status] || CircleMinus;
  return (
    <motion.span
      key={status}
      initial={reduceMotion ? false : { opacity: 0.75 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.28 }}
      className={cn('inline-flex max-w-full min-h-6 items-center gap-1.5 text-xs font-semibold leading-4 px-2 py-1 rounded-full border break-words', styles[status] || styles.none)}
    >
      <Icon size={14} strokeWidth={1.9} aria-hidden="true" className="shrink-0"/>
      {labels[status] || 'Status unavailable'}
    </motion.span>
  );
});

StatusBadge.displayName = 'StatusBadge';
