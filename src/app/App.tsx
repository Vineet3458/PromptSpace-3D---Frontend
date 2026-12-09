import { useEffect } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { AssetLibraryPage } from "../routes/AssetLibraryPage";
import { AuthPage } from "../routes/AuthPage";
import { DashboardPage } from "../routes/DashboardPage";
import { EditorShellPage } from "../routes/EditorShellPage";
import { NewProjectPage } from "../routes/NewProjectPage";
import { NotFoundPage } from "../routes/NotFoundPage";
import { SettingsPage } from "../routes/SettingsPage";
import { useAuthStore } from "../stores/useAuthStore";

export function App() {
  const checkSession = useAuthStore((state) => state.checkSession);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="login" element={<AuthPage key="login" mode="login" />} />
          <Route path="register" element={<AuthPage key="register" mode="register" />} />
          <Route path="projects/new" element={<NewProjectPage />} />
          <Route path="editor" element={<EditorShellPage />} />
          <Route path="editor/:projectId" element={<EditorShellPage />} />
          <Route path="assets" element={<AssetLibraryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
