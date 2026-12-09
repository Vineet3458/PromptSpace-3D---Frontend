import { BrowserRouter, Route, Routes } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { AssetLibraryPage } from "../routes/AssetLibraryPage";
import { DashboardPage } from "../routes/DashboardPage";
import { EditorShellPage } from "../routes/EditorShellPage";
import { NewProjectPage } from "../routes/NewProjectPage";
import { NotFoundPage } from "../routes/NotFoundPage";
import { SettingsPage } from "../routes/SettingsPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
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
