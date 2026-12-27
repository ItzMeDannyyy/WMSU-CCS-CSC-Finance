import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { RequireAdmin, RequireAuth } from "./components/AuthGuard";
import { AuthProvider } from "./hooks/useOfficerAuth";
import { AuditPage } from "./pages/AuditPage";
import { CollectPage } from "./pages/CollectPage";
import { FeesPage } from "./pages/FeesPage";
import { LoginPage } from "./pages/LoginPage";
import { OfficersPage } from "./pages/OfficersPage";
import { SlicePlaceholderPage } from "./pages/SlicePlaceholderPage";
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
                  <SlicePlaceholderPage
                    title="Student Payment Slip"
                    description="System-formatted printable payment slip with control numbers and officer attribution."
                    sliceLabel="Slice 7"
                  />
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
                    <SlicePlaceholderPage
                      title="Audited Collection Summary Slip"
                      description="Official printable audited summary report with signatories."
                      sliceLabel="Slice 7"
                    />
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
      </AuthProvider>
    </BrowserRouter>
  );
}
