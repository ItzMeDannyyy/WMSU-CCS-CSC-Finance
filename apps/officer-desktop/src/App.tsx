import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { RequireAdmin, RequireAuth } from "./components/AuthGuard";
import { Toaster } from "./components/ui/toaster";
import { AuthProvider } from "./hooks/useOfficerAuth";
import { AuditPage } from "./pages/AuditPage";
import { CollectPage } from "./pages/CollectPage";
import { FeesPage } from "./pages/FeesPage";
import { LoginPage } from "./pages/LoginPage";
import { OfficersPage } from "./pages/OfficersPage";
import { SlipPrintPage } from "./pages/SlipPrintPage";
import { StudentsPage } from "./pages/StudentsPage";

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/collect"
            element={
              <RequireAuth>
                <AppShell>
                  <CollectPage />
                </AppShell>
              </RequireAuth>
            }
          />
          <Route
            path="/slips/student/:id"
            element={
              <RequireAuth>
                <AppShell>
                  <SlipPrintPage mode="student" />
                </AppShell>
              </RequireAuth>
            }
          />
          <Route
            path="/audit"
            element={
              <RequireAuth>
                <AppShell>
                  <AuditPage />
                </AppShell>
              </RequireAuth>
            }
          />
          <Route
            path="/slips/audit-summary"
            element={
              <RequireAuth>
                <RequireAdmin>
                  <AppShell>
                    <SlipPrintPage mode="audit-summary" />
                  </AppShell>
                </RequireAdmin>
              </RequireAuth>
            }
          />
          <Route
            path="/students"
            element={
              <RequireAuth>
                <RequireAdmin>
                  <AppShell>
                    <StudentsPage />
                  </AppShell>
                </RequireAdmin>
              </RequireAuth>
            }
          />
          <Route
            path="/fees"
            element={
              <RequireAuth>
                <RequireAdmin>
                  <AppShell>
                    <FeesPage />
                  </AppShell>
                </RequireAdmin>
              </RequireAuth>
            }
          />
          <Route
            path="/officers"
            element={
              <RequireAuth>
                <RequireAdmin>
                  <AppShell>
                    <OfficersPage />
                  </AppShell>
                </RequireAdmin>
              </RequireAuth>
            }
          />
          <Route path="*" element={<Navigate to="/collect" replace />} />
        </Routes>
        <Toaster />
      </AuthProvider>
    </BrowserRouter>
  );
}
