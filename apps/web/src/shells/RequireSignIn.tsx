import { Navigate, Outlet, useLocation } from "react-router";
import { useSession } from "@/lib/session";

/** Pages behind sign-in. A guest who opens one goes to sign in and comes back afterwards. */
export function RequireSignIn() {
  const me = useSession();
  const { pathname, search } = useLocation();
  if (me === undefined) return null;
  if (!me) return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  return <Outlet />;
}
