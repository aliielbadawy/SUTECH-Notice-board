/**
 * Accessible confirmation modal built on the native <dialog> element
 * (focus trapping, Escape key and aria-modal are provided by the browser).
 */

import { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import Button from './Button';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  busy = false,
  onConfirm,
  onCancel,
}) {
  const ref = useRef(null);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const cancel = () => {
    if (!busy) onCancel();
  };

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onCancel={(event) => {
        event.preventDefault(); // keep React in control of `open`
        cancel();
      }}
      onClick={(event) => {
        if (event.target === ref.current) cancel(); // click on backdrop
      }}
    >
      {open && (
        <>
          <div className="dialog__body">
            <span className="dialog__icon" aria-hidden="true">
              <AlertTriangle size={22} />
            </span>
            <div>
              <h2 id={titleId} className="dialog__title">
                {title}
              </h2>
              <p id={messageId} className="dialog__message">
                {message}
              </p>
            </div>
          </div>
          <div className="dialog__footer">
            <Button variant="secondary" onClick={cancel} disabled={busy} autoFocus>
              {cancelLabel}
            </Button>
            <Button variant="danger" onClick={onConfirm} loading={busy}>
              {confirmLabel}
            </Button>
          </div>
        </>
      )}
    </dialog>
  );
}
