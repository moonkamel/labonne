import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { Layout } from './components/Layout';
import { Loading } from './components/ui';
import { LoginPage } from './pages/Login';
import { ShopPage } from './pages/Shop';
import { CollectionPage } from './pages/Collection';
import { AlbumsPage } from './pages/Albums';
import { TradesPage } from './pages/Trades';
import { BoursePage } from './pages/Bourse';

function Routed() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <LoginPage />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<ShopPage />} />
        <Route path="collection" element={<CollectionPage />} />
        <Route path="albums" element={<AlbumsPage />} />
        <Route path="bourse" element={<BoursePage />} />
        <Route path="echanges" element={<TradesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routed />
      </BrowserRouter>
    </AuthProvider>
  );
}
