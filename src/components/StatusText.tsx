import { CheckCircle2, Clock, Construction, Eye, XCircle } from 'lucide-react';
import { STATUS_CONFIG, type GrievanceStatus } from '../types/grievance';

interface StatusLabelProps {
  status: GrievanceStatus;
  compact?: boolean;
}

export function StatusLabel({ status, compact = false }: StatusLabelProps) {
  const cfg = STATUS_CONFIG[status];
  const Icon =
    status === 'resolved'
      ? CheckCircle2
      : status === 'in_progress'
        ? Construction
        : status === 'under_review'
          ? Eye
          : status === 'rejected'
            ? XCircle
            : Clock;

  return (
    <span className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${cfg.textClass} ${compact ? 'text-xs' : 'text-xs'}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {cfg.label}
    </span>
  );
}
