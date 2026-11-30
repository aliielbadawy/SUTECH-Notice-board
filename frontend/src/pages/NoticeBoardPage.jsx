/**
 * Student dashboard (/student) and instructor "student view" (/instructor/board).
 * Shows PUBLISHED announcements only, with search, course and priority filters.
 * Filters live in the URL so they survive navigating to a detail page and back.
 */

import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { AlertTriangle, BookOpen, CalendarDays, Megaphone, SearchX } from 'lucide-react';
import AnnouncementCard from '../components/announcements/AnnouncementCard';
import Button from '../components/ui/Button';
import { SearchInput, Segmented, SelectField } from '../components/ui/FormControls';
import { CardGridSkeleton, EmptyState, ErrorState } from '../components/ui/States';
import { useAuth } from '../context/AuthContext';
import { useAnnouncements } from '../hooks/useAnnouncements';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { filterAnnouncements, sortByDateDesc, sortByPriorityThenDate, uniqueCourses } from '../utils/announcements';
import { firstName, formatLongDate, greeting } from '../utils/format';

const PRIORITY_FILTERS = [
  { value: '', label: 'All' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'important', label: 'Important' },
  { value: 'normal', label: 'Normal' },
];

export default function NoticeBoardPage() {
  const { user } = useAuth();
  const isInstructor = user.role === 'instructor';
  useDocumentTitle(isInstructor ? 'Notice board' : 'Dashboard');

  const { status, data, error, reload } = useAnnouncements({ scope: 'all' });
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const course = params.get('course') ?? '';
  const priority = params.get('priority') ?? '';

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
  const clearFilters = () => setParams({}, { replace: true });

  // Students only ever receive published items; instructors also receive their
  // own drafts with scope=all, so filter them out to show the true student view.
  const published = useMemo(() => sortByDateDesc(data.filter((a) => a.isPublished)), [data]);
  const courses = useMemo(() => uniqueCourses(published), [published]);
  const attention = useMemo(() => sortByPriorityThenDate(published.filter((a) => a.priority !== 'normal')), [published]);
  const results = useMemo(
    () => filterAnnouncements(published, { search, course, priority }),
    [published, search, course, priority],
  );
  const hasFilters = Boolean(search || course || priority);
  const loaded = status === 'success';

  return (
    <>
      <section className="hero">
        <div className="hero__content">
          <p className="eyebrow eyebrow--light">{isInstructor ? 'Notice board · student view' : 'Student dashboard'}</p>
          <h1 className="hero__title">
            {greeting()}, {firstName(user.fullName)}
          </h1>
          <p className="hero__text">
            {isInstructor
              ? 'This is exactly what students see: every published announcement across SUTech courses.'
              : 'Stay up to date with the latest announcements from your instructors.'}
          </p>
          <p className="hero__date">
            <CalendarDays size={15} aria-hidden="true" />
            {formatLongDate(new Date())}
          </p>
        </div>
        <dl className="hero__stats">
          <div className="hero__stat">
            <dt>Notices</dt>
            <dd>{loaded ? published.length : '—'}</dd>
          </div>
          <div className="hero__stat hero__stat--accent">
            <dt>Need attention</dt>
            <dd>{loaded ? attention.length : '—'}</dd>
          </div>
          <div className="hero__stat">
            <dt>Courses</dt>
            <dd>{loaded ? courses.length : '—'}</dd>
          </div>
        </dl>
      </section>

      {loaded && attention.length > 0 && (
        <section className="section" aria-labelledby="attention-heading">
          <div className="section__header">
            <div>
              <h2 id="attention-heading" className="section__title">
                <AlertTriangle size={20} className="section__title-icon" aria-hidden="true" />
                Important &amp; urgent
              </h2>
              <p className="section__subtitle">Notices your instructors have flagged for your attention.</p>
            </div>
            {attention.length > 3 && (
              <Button variant="ghost" size="sm" onClick={() => setParam('priority', 'urgent')}>
                View urgent only
              </Button>
            )}
          </div>
          <div className="card-grid">
            {attention.slice(0, 3).map((a, i) => (
              <AnnouncementCard key={a.id} announcement={a} variant="highlight" index={i} />
            ))}
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="latest-heading">
        <div className="section__header">
          <div>
            <h2 id="latest-heading" className="section__title">
              <Megaphone size={20} className="section__title-icon" aria-hidden="true" />
              Latest announcements
            </h2>
            <p className="section__subtitle">Search and filter every published notice.</p>
          </div>
        </div>

        <div className="toolbar">
          <SearchInput
            className="toolbar__search"
            value={search}
            onChange={(v) => setParam('q', v)}
            label="Search announcements"
            placeholder="Search by title, course or instructor"
          />
          <SelectField
            className="toolbar__select"
            label="Filter by course"
            hideLabel
            value={course}
            onChange={(v) => setParam('course', v)}
            options={[
              { value: '', label: 'All courses' },
              ...courses.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` })),
            ]}
          />
          <Segmented label="Filter by priority" value={priority} options={PRIORITY_FILTERS} onChange={(v) => setParam('priority', v)} />
        </div>

        {status === 'loading' && <CardGridSkeleton count={6} />}

        {status === 'error' && (
          <ErrorState title="We couldn't load announcements" message={error?.message} onRetry={reload} />
        )}

        {loaded && published.length === 0 && (
          <EmptyState
            icon={BookOpen}
            title="No announcements yet"
            message="When your instructors publish course announcements, they will appear here."
          />
        )}

        {loaded && published.length > 0 && results.length === 0 && (
          <EmptyState
            icon={SearchX}
            title="No matching announcements"
            message="Try a different search term or clear the filters."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        )}

        {loaded && results.length > 0 && (
          <>
            <p className="results-meta" aria-live="polite">
              Showing {results.length} of {published.length} announcement{published.length === 1 ? '' : 's'}
              {hasFilters && (
                <button type="button" className="link-btn" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </p>
            <div className="card-grid">
              {results.map((a, i) => (
                <AnnouncementCard key={a.id} announcement={a} index={i} />
              ))}
            </div>
          </>
        )}
      </section>
    </>
  );
}
