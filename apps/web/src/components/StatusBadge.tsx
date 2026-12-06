import type { DocumentSummary } from '../lib/types';
import { statusMeta } from '../lib/format';

interface StatusBadgeProps {
  document: Pick<DocumentSummary, 'status' | 'pendingSubmissions'>;
}

export function StatusBadge({ document }: StatusBadgeProps) {
  const pending = document.status === 'in_review' && document.pendingSubmissions > 0;
  const tone = pending
    ? 'pending'
    : document.status === 'in_review'
      ? 'review'
      : document.status;
  const label = pending ? '待处理' : statusMeta[document.status].label;

  return (
    <span className={`status-chip status-${tone}`}>
      <span className="status-chip-dot" aria-hidden="true" />
      {label}
    </span>
  );
}
