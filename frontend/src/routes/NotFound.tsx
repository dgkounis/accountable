import { Link } from "react-router";
import { PageHeader } from "../components/PageHeader";

export function NotFound({ what = "page" }: { what?: string }) {
  return (
    <>
      <PageHeader title={`This ${what} doesn't exist`} />
      <div className="panel empty">
        <p>It may have been deleted, or the link is wrong.</p>
        <Link className="btn" to="/">
          Go to the dashboard
        </Link>
      </div>
    </>
  );
}
