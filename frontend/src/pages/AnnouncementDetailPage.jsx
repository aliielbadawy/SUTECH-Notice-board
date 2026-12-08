/**
 * Announcement details (/announcements/:id) for both roles.
 * The backend returns 404 for drafts the viewer may not see.
 * The owning instructor additionally gets edit / publish / delete actions.
 */

import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ArrowLeft, BookOpen, CalendarDays, Clock, EyeOff, FileQuestion, Pencil, Send, Trash2, UserRound } from 'lucide-react';
import { getAnnouncement } from '../api/announcements.api';
import { CourseChip, PriorityBadge, StatusBadge } from '../components/ui/Badges';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { EmptyState, ErrorState, Spinner } from '../components/ui/States';
import { useAuth } from '../context/AuthContext';
import { useAnnouncementActions } from '../hooks/useAnnouncementActions';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDateTime } from '../utils/format';
import { homePathFor } from '../utils/roles';

export default function AnnouncementDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { pending, togglePublish, remove } = useAnnouncementActions();

  const [state, setState] = useState({ status: 'loading', announcement: null, error: null });
  const [reloadToken, setReloadToken] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const a = state.announcement;
  useDocumentTitle(a?.title ?? 'Announcement');

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading', announcement: null, error: null });
    getAnnouncement(id, controller.signal)
      .then((announcement) => setState({ status: 'success', announcement, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ status: 'error', announcement: null, error });
      });
    return () => controller.abort();
  }, [id, reloadToken]);

  const goBack = () => {
    if (location.key !== 'default') navigate(-1);
    else navigate(homePathFor(user.role));
  };

  const isOwner = user.role === 'instructor' && a?.instructorId === user.id;
  const busy = a ? pending.has(a.id) : false;

  const handleToggle = async () => {
    const updated = await togglePublish(a);
    if (updated) setState((s) => ({ ...s, announcement: updated }));
  };

  const handleDelete = async () => {
    const ok = await remove(a);
    setConfirmDelete(false);
    if (ok) navigate('/instructor', { replace: true });
  };

  const backButton = (
    <button type="button" className="back-link" onClick={goBack}>
      <ArrowLeft size={17} aria-hidden="true" />
      Back
    </button>
  );

  if (state.status === 'loading') {
    return (
      <>
        {backButton}
        <Spinner label="Loading announcement…" />
      </>
    );
  }

  if (state.status === 'error') {
    const notFound = state.error.status === 404 || state.error.status === 400;
    return (
      <>
        {backButton}
        {notFound ? (
          <EmptyState
            icon={FileQuestion}
            title="Announcement not available"
            message="This announcement does not exist, was deleted, or has not been published yet."
            action={
              <Link to={homePathFor(user.role)} className="btn btn--secondary">
                Go to dashboard
              </Link>
            }
          />
        ) : (
          <ErrorState message={state.error.message} onRetry={() => setReloadToken((n) => n + 1)} />
        )}
      </>
    );
  }

  const edited = a.updatedAt && a.createdAt && new Date(a.updatedAt) - new Date(a.createdAt) > 60_000;

  return (
    <>
      {backButton}

      <div className="detail">
        <article className={`detail__main detail__main--${a.priority}`}>
          <div className="detail__badges">
            <CourseChip code={a.courseCode} />
            <PriorityBadge priority={a.priority} />
            {(isOwner || !a.isPublished) && <StatusBadge published={a.isPublished} />}
          </div>
          <h1 className="detail__title">{a.title}</h1>
          <p className="detail__course">{a.courseName}</p>
          <hr className="detail__divider" />
          <div className="detail__body">{a.description}</div>
        </article>

        <aside className="detail__aside" aria-label="Announcement information">
          <div className="info-card">
            <h2 className="info-card__title">Details</h2>
            <ul className="info-list">
              <li>
                <span className="info-list__icon" aria-hidden="true">
                  <UserRound size={17} />
                </span>
                <span>
                  <span className="info-list__label">Instructor</span>
                  <span className="info-list__value">{a.instructorName}</span>
                </span>
              </li>
              <li>
                <span className="info-list__icon" aria-hidden="true">
                  <BookOpen size={17} />
                </span>
                <span>
                  <span className="info-list__label">Course</span>
                  <span className="info-list__value">
                    {a.courseCode} · {a.courseName}
                  </span>
                </span>
              </li>
              <li>
                <span className="info-list__icon" aria-hidden="true">
                  <CalendarDays size={17} />
                </span>
                <span>
                  <span className="info-list__label">Published</span>
                  <span className="info-list__value">
                    {a.isPublished ? <time dateTime={a.publishedAt}>{formatDateTime(a.publishedAt)}</time> : 'Not published (draft)'}
                  </span>
                </span>
              </li>
              {edited && (
                <li>
                  <span className="info-list__icon" aria-hidden="true">
                    <Clock size={17} />
                  </span>
                  <span>
                    <span className="info-list__label">Last updated</span>
                    <span className="info-list__value">
                      <time dateTime={a.updatedAt}>{formatDateTime(a.updatedAt)}</time>
                    </span>
                  </span>
                </li>
              )}
            </ul>
          </div>

          {isOwner && (
            <div className="info-card">
              <h2 className="info-card__title">Manage</h2>
              <div className="action-stack">
                <Link to={`/instructor/announcements/${a.id}/edit`} className="btn btn--secondary btn--block">
                  <Pencil size={18} aria-hidden="true" />
                  <span>Edit announcement</span>
                </Link>
                <Button
                  variant={a.isPublished ? 'secondary' : 'primary'}
                  block
                  icon={a.isPublished ? EyeOff : Send}
                  loading={busy}
                  onClick={handleToggle}
                >
                  {a.isPublished ? 'Unpublish' : 'Publish now'}
                </Button>
                <Button variant="ghost" className="btn--ghost-danger" block icon={Trash2} disabled={busy} onClick={() => setConfirmDelete(true)}>
                  Delete
                </Button>
              </div>
            </div>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete announcement?"
        message={`"${a.title}" will be permanently deleted. This cannot be undone.`}
        confirmLabel="Delete announcement"
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
