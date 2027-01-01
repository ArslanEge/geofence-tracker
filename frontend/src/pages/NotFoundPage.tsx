import { Link } from 'react-router';
import EmptyState from '../components/EmptyState';
import PageHeader from '../layout/PageHeader';

export default function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" />
      <div className="p-5 lg:p-7">
        <EmptyState
          title="There is no page at this address."
          action={
            <Link to="/" className="font-semibold text-primary-hover">
              Go to the dashboard
            </Link>
          }
        />
      </div>
    </>
  );
}
