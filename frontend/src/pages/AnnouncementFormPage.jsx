/**
 * Create (/instructor/announcements/new) and edit
 * (/instructor/announcements/:id/edit) an announcement.
 *
 * Backend contract:
 *   create: POST /api/announcements { ...fields, publish }
 *   edit:   PUT  /api/announcements/:id { ...fields }  then, only if the
 *           publication state changes, PATCH /:id/publish { published }
 */

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AlertCircle, AlertTriangle, ArrowLeft, BellRing, Circle, Eye, Lightbulb, Save, Send } from 'lucide-react';
import {
  createAnnouncement,
  getAnnouncement,
  setAnnouncementPublished,
  updateAnnouncement,
} from '../api/announcements.api';
import { ApiError } from '../api/client';
import AnnouncementCard from '../components/announcements/AnnouncementCard';
import { StatusBadge } from '../components/ui/Badges';
import Button from '../components/ui/Button';
import { TextField } from '../components/ui/FormControls';
import { ErrorState, Spinner } from '../components/ui/States';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { LIMITS, PRIORITIES } from '../utils/constants';
import { normalizeCourseCode, toAnnouncementPayload, validateAnnouncement } from '../utils/validation';

const EMPTY = { title: '', description: '', courseCode: '', courseName: '', priority: 'normal' };
const FIELD_ORDER = ['title', 'courseCode', 'courseName', 'priority', 'description'];
const PRIORITY_ICONS = { normal: Circle, important: BellRing, urgent: AlertTriangle };

export default function AnnouncementFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  useDocumentTitle(isEdit ? 'Edit announcement' : 'New announcement');

  const [values, setValues] = useState(EMPTY);
  const [original, setOriginal] = useState(null);
  const [load, setLoad] = useState({ status: isEdit ? 'loading' : 'ready', error: null });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(null); // 'draft' | 'publish' | null
  const [formError, setFormError] = useState(null);

  // Load the announcement when editing.
  useEffect(() => {
    if (!isEdit) return undefined;
    const controller = new AbortController();
    setLoad({ status: 'loading', error: null });
    getAnnouncement(id, controller.signal)
      .then((a) => {
        if (a.instructorId !== user.id) {
          setLoad({ status: 'error', error: new ApiError(403, 'You can only edit announcements that you created.') });
          return;
        }
        setOriginal(a);
        setValues({
          title: a.title,
          description: a.description,
          courseCode: a.courseCode,
          courseName: a.courseName,
          priority: a.priority,
        });
        setLoad({ status: 'ready', error: null });
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setLoad({ status: 'error', error });
      });
    return () => controller.abort();
  }, [id, isEdit, user.id]);

  const visibleErrors = useMemo(() => {
    const result = {};
    for (const key of Object.keys(errors)) if (touched[key] && errors[key]) result[key] = errors[key];
    return result;
  }, [errors, touched]);

  const updateField = (name, value) => {
    const next = { ...values, [name]: value };
    setValues(next);
    if (touched[name]) setErrors((e) => ({ ...e, [name]: validateAnnouncement(next)[name] }));
  };

  const handleChange = (event) => updateField(event.target.name, event.target.value);

  const handleBlur = (event) => {
    const { name } = event.target;
    let next = values;
    if (name === 'courseCode') {
      next = { ...values, courseCode: normalizeCourseCode(values.courseCode) };
      setValues(next);
    }
    setTouched((t) => ({ ...t, [name]: true }));
    setErrors((e) => ({ ...e, [name]: validateAnnouncement(next)[name] }));
  };

  const focusFirstError = (fieldErrors) => {
    const first = FIELD_ORDER.find((f) => fieldErrors[f]);
    if (first) document.getElementById(`field-${first}`)?.focus();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    // Enter in a text field submits with the first button ("Save as draft").
    const publish = event.nativeEvent.submitter?.value === 'publish';

    const payload = toAnnouncementPayload(values);
    const validation = validateAnnouncement(values);
    setValues((v) => ({ ...v, courseCode: payload.courseCode }));
    setErrors(validation);
    setTouched(Object.fromEntries(FIELD_ORDER.map((f) => [f, true])));
    if (Object.keys(validation).length > 0) {
      setFormError('Please correct the highlighted fields.');
      focusFirstError(validation);
      return;
    }

    setSubmitting(publish ? 'publish' : 'draft');
    setFormError(null);
    let step = 'save';
    try {
      let saved;
      if (!isEdit) {
        saved = await createAnnouncement({ ...payload, publish });
      } else {
        saved = await updateAnnouncement(id, payload);
        if (saved.isPublished !== publish) {
          step = 'publish';
          saved = await setAnnouncementPublished(id, publish);
        }
      }
      toast.success(
        saved.isPublished ? `"${saved.title}" is published and visible to students.` : `"${saved.title}" was saved as a draft.`,
      );
      navigate('/instructor');
    } catch (err) {
      setSubmitting(null);
      if (err.status === 400 && err.details) {
        setErrors(err.details);
        setFormError('Please correct the highlighted fields.');
        focusFirstError(err.details);
      } else if (step === 'publish') {
        setFormError(`Your changes were saved, but the publication status could not be updated: ${err.message}`);
      } else {
        setFormError(err.message);
      }
    }
  };

  const backLink = (
    <Link to="/instructor" className="back-link">
      <ArrowLeft size={17} aria-hidden="true" />
      Back to dashboard
    </Link>
  );

  if (load.status === 'loading') {
    return (
      <>
        {backLink}
        <Spinner label="Loading announcement…" />
      </>
    );
  }

  if (load.status === 'error') {
    const message =
      load.error.status === 404 ? 'This announcement does not exist or was deleted.' : load.error.message;
    return (
      <>
        {backLink}
        <ErrorState title="Unable to edit this announcement" message={message} />
      </>
    );
  }

  const wasPublished = Boolean(original?.isPublished);
  const preview = {
    id: 0,
    ...toAnnouncementPayload(values),
    title: values.title.trim() || 'Your announcement title',
    description: values.description,
    courseName: values.courseName.trim() || 'Course name',
    isPublished: wasPublished,
    publishedAt: wasPublished ? original.publishedAt : null,
    updatedAt: null,
    instructorName: user.fullName,
  };

  return (
    <>
      {backLink}

      <header className="page-header">
        <div>
          <p className="eyebrow">{isEdit ? 'Edit announcement' : 'New announcement'}</p>
          <h1 className="page-header__title">{isEdit ? original.title : 'Create an announcement'}</h1>
          <p className="page-header__subtitle">
            {isEdit
              ? 'Update the details below. Students only see the announcement while it is published.'
              : 'Save it as a draft to finish later, or publish it to students immediately.'}
          </p>
        </div>
        {isEdit && <StatusBadge published={wasPublished} />}
      </header>

      <div className="form-layout">
        <form className="form-card" onSubmit={handleSubmit} noValidate aria-describedby={formError ? 'form-error' : undefined}>
          {formError && (
            <div id="form-error" className="alert alert--error" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <TextField
            id="field-title"
            name="title"
            label="Title"
            required
            maxLength={LIMITS.title.max}
            value={values.title}
            onChange={handleChange}
            onBlur={handleBlur}
            error={visibleErrors.title}
            placeholder="e.g. Midterm exam moved to Hall B"
            hint={`${LIMITS.title.min}–${LIMITS.title.max} characters. Keep it short and specific.`}
          />

          <div className="form-row">
            <TextField
              id="field-courseCode"
              name="courseCode"
              label="Course code"
              required
              maxLength={LIMITS.courseCode.max}
              value={values.courseCode}
              onChange={handleChange}
              onBlur={handleBlur}
              error={visibleErrors.courseCode}
              placeholder="e.g. CET322"
              autoCapitalize="characters"
              spellCheck={false}
            />
            <TextField
              id="field-courseName"
              name="courseName"
              label="Course name"
              required
              maxLength={LIMITS.courseName.max}
              value={values.courseName}
              onChange={handleChange}
              onBlur={handleBlur}
              error={visibleErrors.courseName}
              placeholder="e.g. Introduction to Cloud Computing"
            />
          </div>

          <fieldset className="field">
            <legend className="field__label">
              <span>
                Priority
                <span className="field__required" aria-hidden="true">
                  *
                </span>
              </span>
            </legend>
            <div className="priority-options">
              {PRIORITIES.map((p, index) => {
                const Icon = PRIORITY_ICONS[p.value];
                const selected = values.priority === p.value;
                return (
                  <label key={p.value} className={`priority-option priority-option--${p.value}${selected ? ' is-selected' : ''}`}>
                    <input
                      id={index === 0 ? 'field-priority' : undefined}
                      type="radio"
                      name="priority"
                      value={p.value}
                      checked={selected}
                      onChange={handleChange}
                      className="visually-hidden"
                    />
                    <Icon className="priority-option__icon" size={18} aria-hidden="true" />
                    <span>
                      <span className="priority-option__label">{p.label}</span>
                      <span className="priority-option__desc">{p.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            {visibleErrors.priority && (
              <p className="field__error">
                <AlertCircle size={14} aria-hidden="true" />
                {visibleErrors.priority}
              </p>
            )}
          </fieldset>

          <TextField
            id="field-description"
            name="description"
            label="Description"
            required
            multiline
            rows={10}
            maxLength={LIMITS.description.max}
            value={values.description}
            onChange={handleChange}
            onBlur={handleBlur}
            error={visibleErrors.description}
            placeholder="Write the full announcement. Line breaks are preserved."
          />

          <div className="form-actions">
            <Link to="/instructor" className="btn btn--ghost form-actions__spacer">
              Cancel
            </Link>
            <Button
              type="submit"
              name="intent"
              value="draft"
              variant="secondary"
              icon={Save}
              loading={submitting === 'draft'}
              disabled={Boolean(submitting)}
            >
              {isEdit && wasPublished ? 'Unpublish & save as draft' : 'Save as draft'}
            </Button>
            <Button
              type="submit"
              name="intent"
              value="publish"
              variant="primary"
              icon={Send}
              loading={submitting === 'publish'}
              disabled={Boolean(submitting)}
            >
              {isEdit && wasPublished ? 'Save & keep published' : 'Publish announcement'}
            </Button>
          </div>
        </form>

        <aside className="form-aside" aria-label="Live preview">
          <p className="preview-label">
            <Eye size={14} aria-hidden="true" />
            Live preview
          </p>
          <AnnouncementCard announcement={preview} linked={false} showStatus />
          <div className="tips-card">
            <p className="tips-card__title">
              <Lightbulb size={16} aria-hidden="true" />
              Writing tips
            </p>
            <ul>
              <li>Put the key change (date, room, deadline) in the title.</li>
              <li>
                Use <strong>Urgent</strong> only for time-critical notices.
              </li>
              <li>Drafts are visible only to you until published.</li>
            </ul>
          </div>
        </aside>
      </div>
    </>
  );
}
