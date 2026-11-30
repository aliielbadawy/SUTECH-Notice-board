import { useCallback, useState } from 'react';
import { deleteAnnouncement, setAnnouncementPublished } from '../api/announcements.api';
import { useToast } from '../context/ToastContext';

/**
 * Publish / unpublish / delete with per-item pending state and toast feedback.
 * Returns the updated announcement (or true for delete) on success, null/false on failure.
 */
export function useAnnouncementActions() {
  const toast = useToast();
  const [pending, setPending] = useState(() => new Set());

  const mark = useCallback((id, busy) => {
    setPending((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const togglePublish = useCallback(
    async (announcement) => {
      mark(announcement.id, true);
      try {
        const updated = await setAnnouncementPublished(announcement.id, !announcement.isPublished);
        toast.success(
          updated.isPublished ? `"${updated.title}" is now published.` : `"${updated.title}" was moved to drafts.`,
        );
        return updated;
      } catch (err) {
        toast.error(err.message);
        return null;
      } finally {
        mark(announcement.id, false);
      }
    },
    [mark, toast],
  );

  const remove = useCallback(
    async (announcement) => {
      mark(announcement.id, true);
      try {
        await deleteAnnouncement(announcement.id);
        toast.success(`"${announcement.title}" was deleted.`);
        return true;
      } catch (err) {
        toast.error(err.message);
        return false;
      } finally {
        mark(announcement.id, false);
      }
    },
    [mark, toast],
  );

  return { pending, togglePublish, remove };
}
