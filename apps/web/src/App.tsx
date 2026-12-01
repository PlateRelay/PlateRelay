import { createBrowserRouter, Outlet, RouterProvider } from "react-router";
import { ThemeToggle } from "@/components/ThemeToggle";
import { NotBuilt } from "@/pages/NotBuilt";

/*
 * One app: the applicant pages at the root, the console under /console (loaded only when visited).
 * Until the shells are built from the design, every route shows a placeholder.
 */
function Frame() {
  return (
    <div className="min-h-dvh">
      <header className="flex h-14 items-center justify-end px-4">
        <ThemeToggle />
      </header>
      <main className="px-4">
        <Outlet />
      </main>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <Frame />,
    children: [
      { path: "/", element: <NotBuilt /> },
      { path: "/console/*", lazy: async () => ({ Component: (await import("@/pages/NotBuilt")).NotBuilt }) },
      { path: "*", element: <NotBuilt /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
