import { Loader2 } from 'lucide-react';

/**
 * @param {'primary'|'secondary'|'ghost'|'gold'|'danger'} [variant]
 * @param {'sm'|'md'|'lg'} [size]
 * @param {boolean} [loading]   shows a spinner and disables the button
 * @param {React.ComponentType} [icon]  lucide icon component
 */
export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  block = false,
  icon: Icon,
  type = 'button',
  className = '',
  disabled,
  children,
  ...rest
}) {
  const classes = ['btn', `btn--${variant}`, `btn--${size}`, block && 'btn--block', className].filter(Boolean).join(' ');
  return (
    <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? (
        <Loader2 className="btn__spinner" size={18} aria-hidden="true" />
      ) : (
        Icon && <Icon size={18} aria-hidden="true" />
      )}
      {children && <span>{children}</span>}
    </button>
  );
}
