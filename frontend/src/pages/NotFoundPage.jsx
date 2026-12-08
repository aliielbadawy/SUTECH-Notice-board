import { Link } from 'react-router';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/ui/States';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { homePathFor } from '../utils/roles';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  const { user } = useAuth();
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      message="The page you are looking for does not exist or has been moved."
      action={
        <Link to={homePathFor(user?.role)} className="btn btn--primary">
          Back to dashboard
        </Link>
      }
    />
  );
}
