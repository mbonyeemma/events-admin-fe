import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Layout } from "@/components/Layout";
import { ConfirmProvider } from "@/components/ui";
import { APP_BASE } from "@/lib/api";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Events from "@/pages/Events";
import NewEvent from "@/pages/NewEvent";
import EventDetail from "@/pages/EventDetail";
import Categories from "@/pages/Categories";
import Seasons from "@/pages/Seasons";
import SeasonDetail from "@/pages/SeasonDetail";
import Team from "@/pages/Team";
import Users from "@/pages/Users";
import Reports from "@/pages/Reports";
import Settings from "@/pages/Settings";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 15_000 } },
});

const routes: Array<[string, JSX.Element]> = [
  ["/", <Dashboard />],
  ["/events", <Events />],
  ["/events/new", <NewEvent />],
  ["/events/:eventId", <EventDetail />],
  ["/categories", <Categories />],
  ["/seasons", <Seasons />],
  ["/seasons/:seasonId", <SeasonDetail />],
  ["/team", <TeamOrUsers />],
  ["/users", <Users />],
  ["/reports", <Reports />],
  ["/settings", <Settings />],
];

/** Old links to site accounts (/team?role=organiser, ?role=buyer, ?view=external) now open Users. */
function TeamOrUsers() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const role = params.get("role");
  if (role === "organiser" || role === "organizer") return <Navigate to="/users" replace />;
  if (role === "buyer" || role === "attendee") return <Navigate to="/users?role=buyer" replace />;
  if (params.get("view") === "external") return <Navigate to="/users" replace />;
  return <Team />;
}

/** Old addresses keep working, with their ?query. */
function Redirect({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ConfirmProvider>
          <Toaster position="top-right" richColors closeButton />
          <BrowserRouter basename={APP_BASE}>
            <Routes>
              <Route path="/login" element={<Login />} />
              {routes.map(([path, element]) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <ProtectedRoute>
                      <Layout>{element}</Layout>
                    </ProtectedRoute>
                  }
                />
              ))}
              {/* "Ticket checkers" is now "Team" */}
              <Route path="/checkers" element={<Redirect to="/team" />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ConfirmProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
