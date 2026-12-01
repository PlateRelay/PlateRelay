import { useEffect } from "react";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import { loadSession } from "@/lib/session";
import { NotBuilt } from "@/pages/NotBuilt";
import { ApplicantShell } from "@/shells/ApplicantShell";
import { RequireSignIn } from "@/shells/RequireSignIn";

/*
 * One app: the applicant pages at the root, the console under /console (its code loads only when visited).
 * Pages not yet built from the design show a placeholder.
 */
const consolePage = (title: Parameters<typeof NotBuilt>[0]["title"]) => ({ element: <NotBuilt title={title} /> });

const router = createBrowserRouter([
  { path: "/login", element: <NotBuilt /> },
  { path: "/register", element: <NotBuilt /> },
  { path: "/forgot-password", element: <NotBuilt /> },
  {
    element: <ApplicantShell />,
    children: [
      { index: true, element: <NotBuilt title="overview" /> },
      {
        element: <RequireSignIn />,
        children: [
          { path: "submit", element: <NotBuilt title="submit" /> },
          { path: "orders", element: <NotBuilt title="orders" /> },
          { path: "orders/:orderId", element: <NotBuilt title="orders" /> },
          { path: "notifications", element: <NotBuilt title="notifications" /> },
          { path: "me/*", element: <NotBuilt title="me" /> },
        ],
      },
    ],
  },
  {
    path: "/console",
    lazy: async () => ({ Component: (await import("@/shells/ConsoleShell")).ConsoleShell }),
    children: [
      { index: true, ...consolePage("overview") },
      { path: "more", lazy: async () => ({ Component: (await import("@/pages/console/MorePage")).MorePage }) },
      { path: "todo", ...consolePage("todo") },
      { path: "review/*", ...consolePage("review") },
      { path: "orders/*", ...consolePage("consoleOrders") },
      { path: "printers/*", ...consolePage("printers") },
      { path: "pickup/*", ...consolePage("pickup") },
      { path: "catalog", ...consolePage("catalog") },
      { path: "form", ...consolePage("form") },
      { path: "announcements", ...consolePage("announcements") },
      { path: "users/*", ...consolePage("users") },
      { path: "daemons", ...consolePage("daemons") },
      { path: "audit/*", ...consolePage("audit") },
      { path: "settings/*", ...consolePage("settings") },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);

export function App() {
  useEffect(() => {
    void loadSession();
  }, []);
  return <RouterProvider router={router} />;
}
