/**
 * Instructor dashboard (/instructor): statistics and management of the
 * instructor's OWN announcements (GET /api/announcements?scope=mine).
 */

import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AlertTriangle, CheckCircle2, Eye, EyeOff, FilePlus2, FileText, Layers, Pencil, SearchX, Send, Trash2 } from 'lucide-react';
import { CourseChip, PriorityBadge, StatusBadge } from '../components/ui/Badges';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { SearchInput, Segmented, SelectField } from '../components/ui/FormControls';
import StatCard from '../components/ui/StatCard';
import { EmptyState, ErrorState, TableSkeleton } from '../components/ui/States';
import { useAuth } from '../context/AuthContext';
import { useAnnouncementActions } from '../hooks/useAnnouncementActions';
import { useAnnouncements } from '../hooks/useAnnouncements';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { filterAnnouncements, sortByDateDesc, uniqueCourses } from '../utils/announcements';
import { firstName, formatDate, formatRelative } from '../utils/format';

export default function InstructorDashboardPage() {
  useDocumentTitle('Instructor dashboard');
  const { user } = useAuth();
  const { status, data, error, reload, setData } = useAnnouncements({ scope: 'mine' });
  const { pending, togglePublish, remove } = useAnnouncementActions();
  const [toDelete, setToDelete] = useState(null);

  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const course = params.get('course') ?? '';
  const statusFilter = params.get('status') ?? '';
  const setParam = (key, value) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  const sorted = useMemo(() => sortByDateDesc(data), [data]);
  const stats = useMemo(() => {
    const published = data.filter((a) => a.isPublished).length;
    return {
      total: data.length,
      published,
      drafts: data.length - published,
      attention: data.filter((a) => a.isPublished && a.priority !== 'normal').length,
    };
  }, [data]);
  const courses = useMemo(() => uniqueCourses(data), [data]);
  const rows = useMemo(
    () => filterAnnouncements(sorted, { search, course, status: statusFilter }),
    [sorted, search, course, statusFilter],
  );
  const loaded = status === 'success';
  const show = (value) => (loaded ? value : '—');

  const handleToggle = async (announcement) => {
    const updated = await togglePublish(announcement);
    if (updated) setData((list) => list.map((a) => (a.id === updated.id ? updated : a)));
  };

  const handleDelete = async () => {
    const target = toDelete;
    const ok = await remove(target);
    if (ok) setData((list) => list.filter((a) => a.id !== target.id));
    setToDelete(null);
  };

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Instructor workspace</p>
          <h1 className="page-header__title">Welcome back, {firstName(user.fullName)}</h1>
          <p className="page-header__subtitle">Create, publish and manage announcements for your courses.</p>
        </div>
        <Link to="/instructor/announcements/new" className="btn btn--primary btn--lg">
          <FilePlus2 size={18} aria-hidden="true" />
          <span>New announcement</span>
        </Link>
      </header>

      <div className="stats-grid">
        <StatCard icon={Layers} label="Total announcements" value={show(stats.total)} tone="navy" />
        <StatCard icon={CheckCircle2} label="Published" value={show(stats.published)} tone="success" delay={60} />
        <StatCard icon={FileText} label="Drafts" value={show(stats.drafts)} tone="draft" delay={120} />
        <StatCard icon={AlertTriangle} label="Published · high priority" value={show(stats.attention)} tone="gold" delay={180} />
      </div>

      <section aria-labelledby="manage-heading">
        <div className="section__header">
          <div>
            <h2 id="manage-heading" className="section__title">
              My announcements
            </h2>
            <p className="section__subtitle">Only you can edit, publish or delete these announcements.</p>
          </div>
        </div>

        <div className="toolbar">
          <SearchInput
            className="toolbar__search"
            value={search}
            onChange={(v) => setParam('q', v)}
            label="Search my announcements"
            placeholder="Search title, description or course"
          />
          <SelectField
            className="toolbar__select"
            label="Filter by course"
            hideLabel
            value={course}
            onChange={(v) => setParam('course', v)}
            options={[{ value: '', label: 'All courses' }, ...courses.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))]}
          />
          <Segmented
            label="Filter by status"
            value={statusFilter}
            onChange={(v) => setParam('status', v)}
            options={[
              { value: '', label: 'All', count: loaded ? stats.total : undefined },
              { value: 'published', label: 'Published', count: loaded ? stats.published : undefined },
              { value: 'draft', label: 'Drafts', count: loaded ? stats.drafts : undefined },
            ]}
          />
        </div>

        {status === 'loading' && <TableSkeleton />}
        {status === 'error' && <ErrorState title="We couldn't load your announcements" message={error?.message} onRetry={reload} />}

        {loaded && data.length === 0 && (
          <EmptyState
            icon={FilePlus2}
            title="You haven't created any announcements yet"
            message="Create your first announcement. You can save it as a draft or publish it to students straight away."
            action={
              <Link to="/instructor/announcements/new" className="btn btn--primary">
                <FilePlus2 size={18} aria-hidden="true" />
                <span>Create announcement</span>
              </Link>
            }
          />
        )}

        {loaded && data.length > 0 && rows.length === 0 && (
          <EmptyState
            icon={SearchX}
            title="No announcements match your filters"
            action={
              <button type="button" className="btn btn--secondary" onClick={() => setParams({}, { replace: true })}>
                Clear filters
              </button>
            }
          />
        )}

        {loaded && rows.length > 0 && (
          <div className="table-card">
            <table className="data-table">
              <caption className="visually-hidden">My announcements</caption>
              <thead>
                <tr>
                  <th scope="col">Announcement</th>
                  <th scope="col">Priority</th>
                  <th scope="col">Status</th>
                  <th scope="col">Date</th>
                  <th scope="col" className="col-actions">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => {
                  const busy = pending.has(a.id);
                  return (
                    <tr key={a.id}>
                      <td className="cell-title">
                        <Link to={`/announcements/${a.id}`} className="table-title">
                          {a.title}
                        </Link>
                        <span className="table-sub">
                          <CourseChip code={a.courseCode} />
                          {a.courseName}
                        </span>
                      </td>
                      <td data-label="Priority">
                        <PriorityBadge priority={a.priority} />
                      </td>
                      <td data-label="Status">
                        <StatusBadge published={a.isPublished} />
                      </td>
                      <td data-label={a.isPublished ? 'Published' : 'Last edited'}>
                        <time
                          className="table-date"
                          dateTime={a.isPublished ? a.publishedAt : a.updatedAt}
                          title={formatDate(a.isPublished ? a.publishedAt : a.updatedAt)}
                        >
                          {formatRelative(a.isPublished ? a.publishedAt : a.updatedAt)}
                        </time>
                      </td>
                      <td className="col-actions">
                        <div className="table-actions">
                          <Link to={`/announcements/${a.id}`} className="icon-btn" aria-label={`View "${a.title}"`} title="View">
                            <Eye size={17} aria-hidden="true" />
                          </Link>
                          <Link
                            to={`/instructor/announcements/${a.id}/edit`}
                            className="icon-btn"
                            aria-label={`Edit "${a.title}"`}
                            title="Edit"
                          >
                            <Pencil size={17} aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            className={`icon-btn ${a.isPublished ? '' : 'icon-btn--success'}`}
                            onClick={() => handleToggle(a)}
                            disabled={busy}
                            aria-label={a.isPublished ? `Unpublish "${a.title}"` : `Publish "${a.title}"`}
                            title={a.isPublished ? 'Unpublish (move to drafts)' : 'Publish'}
                          >
                            {a.isPublished ? <EyeOff size={17} aria-hidden="true" /> : <Send size={17} aria-hidden="true" />}
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn--danger"
                            onClick={() => setToDelete(a)}
                            disabled={busy}
                            aria-label={`Delete "${a.title}"`}
                            title="Delete"
                          >
                            <Trash2 size={17} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete announcement?"
        message={toDelete ? `"${toDelete.title}" will be permanently deleted. This cannot be undone.` : ''}
        confirmLabel="Delete announcement"
        busy={toDelete ? pending.has(toDelete.id) : false}
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
