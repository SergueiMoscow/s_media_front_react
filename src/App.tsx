import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import AppLayout from './components/layout/AppLayout';
import { RequireAuth } from './router/RequireAuth';
import HomePage from './pages/HomePage';
import AboutPage from './pages/AboutPage';
import LoginPage from './pages/LoginPage';
import StoragesPage from './pages/StoragesPage';
import FolderContentPage from './pages/FolderContentPage';
import CatalogContentPage from './pages/CatalogContentPage';
import AnalyzerPage from './pages/AnalyzerPage';
import AnalyzerDetailPage from './pages/AnalyzerDetailPage';
import FacesPage from './pages/FacesPage';
import PlacesPage from './pages/PlacesPage';
import PlaceDetailPage from './pages/PlaceDetailPage';
import AlbumsPage from './pages/AlbumsPage';
import AlbumDetailPage from './pages/AlbumDetailPage';
import PublicAlbumPage from './pages/PublicAlbumPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<HomePage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="login" element={<LoginPage />} />

            <Route element={<RequireAuth />}>
              <Route path="storages" element={<StoragesPage />} />
              <Route path="folder_content" element={<FolderContentPage />} />
              <Route
                path="folder_content/:server/:storage/*"
                element={<FolderContentPage />}
              />
              <Route
                path="catalog_content/:server_id/:storage_id"
                element={<CatalogContentPage />}
              />
              <Route path="analyzer" element={<AnalyzerPage />} />
              <Route path="analyzer/:server_id" element={<AnalyzerDetailPage />} />
              <Route path="faces" element={<FacesPage />} />
              <Route path="places" element={<PlacesPage />} />
              <Route path="places/:server_id/:place_id" element={<PlaceDetailPage />} />
              <Route path="albums" element={<AlbumsPage />} />
              <Route path="albums/:album_id" element={<AlbumDetailPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>

          {/* Публичная страница альбома — вне AppLayout (без меню/логина). */}
          <Route path="/s/:token" element={<PublicAlbumPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
