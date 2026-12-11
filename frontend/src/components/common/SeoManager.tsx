import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

type PageMetadata = {
  title: string;
  description: string;
  noIndex?: boolean;
};

const SITE_URL = 'https://librerialapalacio.vercel.app';

const DEFAULT_METADATA: PageMetadata = {
  title: 'La Palacio Libros | Librería marika y lesbiana',
  description:
    'Librería online independiente, marika y lesbiana. Explorá libros, fanzines y novedades.',
};

const PAGE_METADATA: Record<string, PageMetadata> = {
  '/': DEFAULT_METADATA,
  '/catalogo': {
    title: 'Catálogo de libros y fanzines | La Palacio Libros',
    description:
      'Explorá el catálogo de libros y fanzines de La Palacio Libros.',
  },
  '/libros': {
    title: 'Libros | La Palacio Libros',
    description: 'Encontrá libros en el catálogo de La Palacio Libros.',
  },
  '/novedades': {
    title: 'Novedades | La Palacio Libros',
    description: 'Conocé las últimas novedades de La Palacio Libros.',
  },
  '/fanzines': {
    title: 'Fanzines | La Palacio Libros',
    description: 'Explorá los fanzines disponibles en La Palacio Libros.',
  },
  '/usados': {
    title: 'Libros usados | La Palacio Libros',
    description: 'Encontrá libros usados disponibles en La Palacio Libros.',
  },
  '/escritorxs': {
    title: 'Escritorxs | La Palacio Libros',
    description: 'Conocé lxs escritorxs de La Palacio Libros.',
  },
  '/nosotrxs': {
    title: 'Sobre La Palacio Libros',
    description:
      'Conocé La Palacio, una librería online independiente, marika y lesbiana.',
  },
  '/contacto': {
    title: 'Contacto | La Palacio Libros',
    description: 'Contactate con La Palacio Libros.',
  },
  '/results': {
    title: 'Resultados de búsqueda | La Palacio Libros',
    description: 'Resultados de búsqueda del catálogo de La Palacio Libros.',
    noIndex: true,
  },
  '/login': {
    title: 'Ingresar | La Palacio Libros',
    description: 'Ingresá a tu cuenta de La Palacio Libros.',
    noIndex: true,
  },
  '/register': {
    title: 'Crear cuenta | La Palacio Libros',
    description: 'Creá tu cuenta en La Palacio Libros.',
    noIndex: true,
  },
};

function setMetaByName(name: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(
    `meta[name="${name}"]`,
  );

  if (!element) {
    element = document.createElement('meta');
    element.name = name;
    document.head.appendChild(element);
  }

  element.content = content;
}

function setMetaByProperty(property: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(
    `meta[property="${property}"]`,
  );

  if (!element) {
    element = document.createElement('meta');
    element.setAttribute('property', property);
    document.head.appendChild(element);
  }

  element.content = content;
}

export function SeoManager() {
  const location = useLocation();

  useEffect(() => {
    const pathname = location.pathname.replace(/\/+$/, '') || '/';
    const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
    const isWriterRoute = /^\/writers\/[^/]+$/.test(pathname);

    const metadata: PageMetadata = isAdminRoute
      ? {
        title: 'Administración | La Palacio Libros',
        description: 'Panel de administración de La Palacio Libros.',
        noIndex: true,
      }
      : isWriterRoute
        ? {
          title: 'Escritorx | La Palacio Libros',
          description: 'Conocé más sobre lxs escritorxs de La Palacio Libros.',
        }
        : PAGE_METADATA[pathname] ?? DEFAULT_METADATA;

    const canonicalUrl = `${SITE_URL}${pathname}`;
    const robots = metadata.noIndex ? 'noindex,nofollow' : 'index,follow';

    document.title = metadata.title;
    setMetaByName('description', metadata.description);
    setMetaByName('robots', robots);
    setMetaByProperty('og:title', metadata.title);
    setMetaByProperty('og:description', metadata.description);
    setMetaByProperty('og:url', canonicalUrl);
    setMetaByProperty('og:type', 'website');

    let canonical = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );

    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }

    canonical.href = canonicalUrl;
  }, [location.pathname]);

  return null;
}