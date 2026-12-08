import { AlertTriangle, BellRing, CheckCircle2, Circle, FileText } from 'lucide-react';
import { PRIORITY_LABELS } from '../../utils/constants';

const PRIORITY_ICONS = { urgent: AlertTriangle, important: BellRing, normal: Circle };

export function PriorityBadge({ priority }) {
  const Icon = PRIORITY_ICONS[priority] ?? Circle;
  return (
    <span className={`badge badge--${priority}`}>
      <Icon size={12} strokeWidth={2.5} aria-hidden="true" />
      {PRIORITY_LABELS[priority] ?? priority}
    </span>
  );
}

export function StatusBadge({ published }) {
  return published ? (
    <span className="badge badge--published">
      <CheckCircle2 size={12} strokeWidth={2.5} aria-hidden="true" />
      Published
    </span>
  ) : (
    <span className="badge badge--draft">
      <FileText size={12} strokeWidth={2.5} aria-hidden="true" />
      Draft
    </span>
  );
}

export function CourseChip({ code }) {
  return <span className="course-chip">{code}</span>;
}
