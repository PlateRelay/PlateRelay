import { LanguagePage, LoginMethodsPage, MePage, NicknamePage, NotifyPage, PasswordPage, ProfilePage } from "@/pages/me/MePages";
import { AnnouncementPage, NotificationsPage } from "@/pages/me/Notifications";
import { useEffect } from "react";
import { createBrowserRouter, Outlet, RouterProvider, useRouteError } from "react-router";
import { ConsolePage } from "@/components/ConsolePage";
import { GlobalBanners, newVersion } from "@/components/GlobalBanners";
import { loadSession } from "@/lib/session";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import { SetupPage } from "@/pages/auth/SetupPage";
import { MyOrderPage } from "@/pages/applicant/MyOrderPage";
import { MyOrdersPage } from "@/pages/applicant/MyOrdersPage";
import { SubmitPage } from "@/pages/applicant/SubmitPage";
import { ErrorPage } from "@/pages/ErrorPage";
import { NotBuilt } from "@/pages/NotBuilt";
import { OverviewPage } from "@/pages/OverviewPage";
import { ApplicantShell } from "@/shells/ApplicantShell";
import { RequireSignIn } from "@/shells/RequireSignIn";

/*
 * One app: the applicant pages at the root, the console under /console (its code loads only when visited).
 * Pages not yet built from the design show a placeholder.
 */
const settingsPage = async () => ({ Component: (await import("@/pages/console/settings/SettingsPage")).SettingsPage });

const consolePage = (page: Parameters<typeof NotBuilt>[0]["page"]) => ({
  element: (
    <ConsolePage>
      <NotBuilt page={page} />
    </ConsolePage>
  ),
});

/* A page's code that is gone from the server means the panel was updated after this tab opened. */
function RouteError() {
  const error = useRouteError();
  const stale = error instanceof TypeError && /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(error.message);
  useEffect(() => {
    if (stale) newVersion.set(true);
  }, [stale]);
  /* This replaces Root, so the banners (including the one asking to refresh for the new version) are drawn here too. */
  return (
    <>
      <GlobalBanners />
      <ErrorPage kind="down" onRetry={() => location.reload()} />
    </>
  );
}

function Root() {
  return (
    <>
      <GlobalBanners />
      <Outlet />
    </>
  );
}

const pages = [
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/setup", element: <SetupPage /> },
  {
    element: <ApplicantShell />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: "orders", element: <MyOrdersPage /> },
      { path: "announcement", element: <AnnouncementPage /> },
      {
        element: <RequireSignIn />,
        children: [
          { path: "submit", element: <SubmitPage /> },
          { path: "orders/:orderId", element: <MyOrderPage /> },
          { path: "notifications", element: <NotificationsPage /> },
          { path: "me", element: <MePage /> },
          { path: "me/profile", element: <ProfilePage /> },
          { path: "me/nickname", element: <NicknamePage /> },
          { path: "me/password", element: <PasswordPage /> },
          { path: "me/language", element: <LanguagePage /> },
          { path: "me/login-methods", element: <LoginMethodsPage /> },
          { path: "me/notify", element: <NotifyPage /> },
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
      { path: "todo", lazy: async () => ({ Component: (await import("@/pages/console/TodoPage")).TodoPage }) },
      { path: "review", lazy: async () => ({ Component: (await import("@/pages/console/ReviewPage")).ReviewPage }) },
      { path: "review/:number", lazy: async () => ({ Component: (await import("@/pages/console/ReviewPage")).ReviewPage }) },
      { path: "orders", lazy: async () => ({ Component: (await import("@/pages/console/OrdersPage")).OrdersPage }) },
      { path: "orders/print", lazy: async () => ({ Component: (await import("@/pages/console/OrdersPage")).OrdersPage }) },
      { path: "orders/:number", lazy: async () => ({ Component: (await import("@/pages/console/OrderDetailPage")).OrderDetailPage }) },
      { path: "orders/*", ...consolePage("consoleOrders") },
      { path: "printers", lazy: async () => ({ Component: (await import("@/pages/console/PrintersPage")).PrintersPage }) },
      { path: "printers/add", lazy: async () => ({ Component: (await import("@/pages/console/PrintersPage")).PrintersPage }) },
      { path: "printers/models", lazy: async () => ({ Component: (await import("@/pages/console/PrinterModelsPage")).PrinterModelsPage }) },
      { path: "printers/:printerId", lazy: async () => ({ Component: (await import("@/pages/console/PrinterDetailPage")).PrinterDetailPage }) },
      { path: "printers/*", ...consolePage("printers") },
      { path: "pickup", lazy: async () => ({ Component: (await import("@/pages/console/PickupPage")).PickupPage }) },
      { path: "catalog", lazy: async () => ({ Component: (await import("@/pages/console/CatalogPage")).CatalogPage }) },
      { path: "form", lazy: async () => ({ Component: (await import("@/pages/console/FormPage")).FormPage }) },
      { path: "announcements", lazy: async () => ({ Component: (await import("@/pages/console/AnnouncementsPage")).AnnouncementsPage }) },
      { path: "users", lazy: async () => ({ Component: (await import("@/pages/console/UsersPage")).UsersPage }) },
      { path: "users/invites", lazy: async () => ({ Component: (await import("@/pages/console/UsersPage")).UsersPage }) },
      { path: "users/:userId", lazy: async () => ({ Component: (await import("@/pages/console/UsersPage")).UsersPage }) },
      { path: "daemons", lazy: async () => ({ Component: (await import("@/pages/console/DaemonsPage")).DaemonsPage }) },
      { path: "audit", lazy: async () => ({ Component: (await import("@/pages/console/LogsPage")).LogsPage }) },
      { path: "audit/system", lazy: async () => ({ Component: (await import("@/pages/console/LogsPage")).LogsPage }) },
      { path: "settings", lazy: settingsPage },
      { path: "settings/:section", lazy: settingsPage },
      { path: "*", element: <ErrorPage console /> },
    ],
  },
  { element: <ApplicantShell />, children: [{ path: "*", element: <ErrorPage /> }] },
];

const router = createBrowserRouter([{ element: <Root />, errorElement: <RouteError />, children: pages }]);

export function App() {
  useEffect(() => {
    void loadSession();
  }, []);
  return <RouterProvider router={router} />;
}
