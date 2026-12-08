/** Accessible form controls: labels, hints, counters and error messages are wired via aria attributes. */

import { useId } from 'react';
import { AlertCircle, Search, X } from 'lucide-react';

function FieldMessages({ hintId, errorId, hint, error }) {
  return (
    <>
      {hint && !error && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="field__error">
          <AlertCircle size={14} aria-hidden="true" />
          {error}
        </p>
      )}
    </>
  );
}

function describedBy(hint, error, hintId, errorId) {
  return [hint && !error ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
}

function Counter({ value = '', max }) {
  if (!max) return null;
  const over = value.length > max;
  return (
    <span className={`field__counter${over ? ' is-over' : ''}`} aria-live={over ? 'polite' : 'off'}>
      {value.length.toLocaleString('en-GB')} / {max.toLocaleString('en-GB')}
    </span>
  );
}

export function TextField({ id, label, hint, error, required, maxLength, value, multiline = false, rows = 8, ...inputProps }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const Component = multiline ? 'textarea' : 'input';

  return (
    <div className="field">
      <label className="field__label" htmlFor={fieldId}>
        <span>
          {label}
          {required && (
            <span className="field__required" aria-hidden="true">
              *
            </span>
          )}
        </span>
        <Counter value={value} max={maxLength} />
      </label>
      <Component
        id={fieldId}
        className={multiline ? 'textarea' : 'input'}
        value={value}
        rows={multiline ? rows : undefined}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(hint, error, hintId, errorId)}
        {...inputProps}
      />
      <FieldMessages hint={hint} error={error} hintId={hintId} errorId={errorId} />
    </div>
  );
}

export function SelectField({ label, hideLabel = false, value, onChange, options, className = '' }) {
  const id = useId();
  return (
    <div className={`field ${className}`}>
      <label className={hideLabel ? 'visually-hidden' : 'field__label'} htmlFor={id}>
        {label}
      </label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', label = 'Search', className = '' }) {
  const id = useId();
  return (
    <div className={`input-group ${className}`}>
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <Search className="input-group__icon" size={18} aria-hidden="true" />
      <input
        id={id}
        type="search"
        className="input input--with-icon"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
      />
      {value && (
        <button type="button" className="icon-btn input-group__action" onClick={() => onChange('')} aria-label="Clear search">
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Segmented control (single choice) implemented with toggle buttons. */
export function Segmented({ label, value, options, onChange }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="segmented__btn"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && <span className="segmented__count">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
