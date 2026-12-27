import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { RequireAdmin, RequireAuth } from "./components/AuthGuard";
import { AuthProvider } from "./hooks/useOfficerAuth";
import { LoginPage } from "./pages/LoginPage";
import { SlicePlaceholderPage } from "./pages/SlicePlaceholderPage";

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
                  <SlicePlaceholderPage
                    title="Collection Workspace"
                    description="Search students and mark individual fee categories as paid."
                    sliceLabel="Slice 5"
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
                  <SlicePlaceholderPage
                    title="Audit Ledger & Logs"
                    description="Automatic exact-centavo totals per fee category, officer, and chronological events."
                    sliceLabel="Slice 6"
                  />
                </AppShell>
              </RequireAuth>
            }
          />
          <Route
            path="/students"
            element={
              <RequireAuth>
                <RequireAdmin>
                  <AppShell>
                    <SlicePlaceholderPage
                      title="Student Roster & Import"
                      description="Import college CSV rosters and maintain individual student records."
                      sliceLabel="Slice 4"
                    />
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
                    <SlicePlaceholderPage
                      title="Fee Categories"
                      description="Configure independent fixed-amount college and council fee categories."
                      sliceLabel="Slice 3"
                    />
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
                    <SlicePlaceholderPage
                      title="Officer Management"
                      description="Create Council Collector or Finance Admin accounts and deactivate officers."
                      sliceLabel="Slice 2"
                    />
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
