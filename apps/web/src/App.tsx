import { useEffect } from "react";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import { ConsolePage } from "@/components/ConsolePage";
import { loadSession } from "@/lib/session";
import { NotBuilt } from "@/pages/NotBuilt";
import { OverviewPage } from "@/pages/OverviewPage";
import { ApplicantShell } from "@/shells/ApplicantShell";
import { RequireSignIn } from "@/shells/RequireSignIn";

/*
 * One app: the applicant pages at the root, the console under /console (its code loads only when visited).
 * Pages not yet built from the design show a placeholder.
 */
const consolePage = (page: Parameters<typeof NotBuilt>[0]["page"]) => ({
  element: (
    <ConsolePage>
      <NotBuilt page={page} />
    </ConsolePage>
  ),
});

const router = createBrowserRouter([
  { path: "/login", element: <NotBuilt /> },
  { path: "/register", element: <NotBuilt /> },
  { path: "/forgot-password", element: <NotBuilt /> },
  {
    element: <ApplicantShell />,
    children: [
      { index: true, element: <OverviewPage /> },
      {
        element: <RequireSignIn />,
        children: [
          { path: "submit", element: <NotBuilt page="submit" /> },
          { path: "orders", element: <NotBuilt page="orders" /> },
          { path: "orders/:orderId", element: <NotBuilt page="orders" /> },
          { path: "notifications", element: <NotBuilt page="notifications" /> },
          { path: "me/*", element: <NotBuilt page="me" /> },
        ],
      },
    ],
  },
  {
    path: "/console",
    lazy: async () => ({ Component: (await import("@/shells/ConsoleShell")).ConsoleShell }),
    children: [
      { index: true, lazy: async () => ({ Component: (await import("@/pages/console/ConsoleOverviewPage")).ConsoleOverviewPage }) },
      { path: "more", lazy: async () => ({ Component: (await import("@/pages/console/MorePage")).MorePage }) },
      { path: "todo", ...consolePage("todo") },
      { path: "review/*", ...consolePage("review") },
      { path: "orders", lazy: async () => ({ Component: (await import("@/pages/console/OrdersPage")).OrdersPage }) },
      { path: "orders/print", lazy: async () => ({ Component: (await import("@/pages/console/OrdersPage")).OrdersPage }) },
      { path: "orders/:number", lazy: async () => ({ Component: (await import("@/pages/console/OrderDetailPage")).OrderDetailPage }) },
      { path: "orders/*", ...consolePage("consoleOrders") },
      { path: "printers", lazy: async () => ({ Component: (await import("@/pages/console/PrintersPage")).PrintersPage }) },
      { path: "printers/add", lazy: async () => ({ Component: (await import("@/pages/console/PrintersPage")).PrintersPage }) },
      { path: "printers/models", lazy: async () => ({ Component: (await import("@/pages/console/PrinterModelsPage")).PrinterModelsPage }) },
      { path: "printers/:printerId", lazy: async () => ({ Component: (await import("@/pages/console/PrinterDetailPage")).PrinterDetailPage }) },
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
