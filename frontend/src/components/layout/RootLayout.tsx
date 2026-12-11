/**
 * RootLayout - Layout principal de la tienda
 * @module components/layout/RootLayout
 */

import { Outlet } from 'react-router-dom';
import { Footer } from './Footer';
import { Header } from './Header';
import { ScrollToTop } from '../common/ScrollToTop';
import { SeoManager } from '../common/SeoManager';
import '../../styles/layout/root-layout.css';

export function RootLayout() {
  return (
    <div className="layout">
      <SeoManager />
      <ScrollToTop />
      <Header />
      <main className="main-content">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}