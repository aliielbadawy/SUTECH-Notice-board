/** Loading, empty and error states shared by all pages. */

import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import Button from './Button';
import Logo from '../brand/Logo';

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="loader" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function FullPageLoader({ label = 'Loading…' }) {
  return (
    <div className="full-page-loader" role="status">
      <Logo tone="dark" size="lg" />
      <span className="spinner" aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, message, action }) {
  return (
    <div className="state">
      <span className="state__icon" aria-hidden="true">
        <Icon size={26} />
      </span>
      <h3 className="state__title">{title}</h3>
      {message && <p className="state__message">{message}</p>}
      {action && <div className="state__action">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div className="state state--error" role="alert">
      <span className="state__icon" aria-hidden="true">
        <AlertCircle size={26} />
      </span>
      <h3 className="state__title">{title}</h3>
      {message && <p className="state__message">{message}</p>}
      {onRetry && (
        <div className="state__action">
          <Button variant="secondary" icon={RefreshCw} onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }) {
  return (
    <div className="card-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton-card">
          <div className="skeleton" style={{ width: '35%' }} />
          <div className="skeleton skeleton--lg" style={{ width: '85%' }} />
          <div className="skeleton" style={{ width: '100%' }} />
          <div className="skeleton" style={{ width: '70%' }} />
          <div className="skeleton" style={{ width: '50%', marginTop: '0.5rem' }} />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="table-card table-card--skeleton" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="table-skeleton-row">
          <div className="skeleton" style={{ width: '40%' }} />
          <div className="skeleton" style={{ width: '12%' }} />
          <div className="skeleton" style={{ width: '12%' }} />
          <div className="skeleton" style={{ width: '14%' }} />
        </div>
      ))}
    </div>
  );
}
