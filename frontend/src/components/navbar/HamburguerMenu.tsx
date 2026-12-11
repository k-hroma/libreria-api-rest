import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { X } from '@boxicons/react';
import { useAuth } from '../../hooks/useAuth';
import '../../styles/layout/navbar/hamburguer-menu.css';

interface HamburguerMenuProps {
  isOpen: boolean;
  onClose: () => void;
  isAuthenticated?: boolean;
  onLogout?: () => void;
  userName?: string;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const HamburguerMenu = ({
  isOpen,
  onClose,
  isAuthenticated = false,
  onLogout,
}: HamburguerMenuProps) => {
  const { isAdmin } = useAuth();
  const menuRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const menu = menuRef.current;

    if (!menu) return;

    const previouslyFocusedElement =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusableElements =
      menu.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
    focusableElements[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const currentFocusableElements =
        menu.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);

      if (currentFocusableElements.length === 0) {
        event.preventDefault();
        return;
      }

      const firstElement = currentFocusableElements[0];
      const lastElement =
        currentFocusableElements[currentFocusableElements.length - 1];
      const focusIsOutsideMenu = !menu.contains(document.activeElement);

      if (
        event.shiftKey &&
        (document.activeElement === firstElement || focusIsOutsideMenu)
      ) {
        event.preventDefault();
        lastElement.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === lastElement || focusIsOutsideMenu)
      ) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);

      if (previouslyFocusedElement?.isConnected) {
        previouslyFocusedElement.focus();
      }
    };
  }, [isOpen, onClose]);

  const handleLogoutClick = () => {
    if (onLogout) {
      onLogout();
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="hamburguer-menu__overlay"
      onClick={onClose}
    >
      <aside
        ref={menuRef}
        className="hamburguer-menu"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Menú de navegación"
      >
        <div className="hamburguer-menu__container">
          <div className="hamburguer-menu__header">
            <button
              className="hamburguer-menu__close"
              type="button"
              onClick={onClose}
              aria-label="Cerrar menú"
            >
              <X fill="#FF76DC" size="md" />
            </button>
          </div>

          <nav className="hamburguer-menu__nav">
            <Link className="hamburguer-menu__link" to="/" onClick={onClose}>
              Home
            </Link>

            {isAdmin && (
              <div className="hamburguer-menu__submenu">
                <Link
                  className="hamburguer-menu__sublink"
                  to="/admin"
                  onClick={onClose}
                >
                  Dashboard
                </Link>
              </div>
            )}

            <Link
              className="hamburguer-menu__link"
              to="/catalogo"
              onClick={onClose}
            >
              Catálogo
            </Link>

            <div className="hamburguer-menu__submenu">
              <Link
                className="hamburguer-menu__sublink"
                to="/usados"
                onClick={onClose}
              >
                Usados
              </Link>
              <Link
                className="hamburguer-menu__sublink"
                to="/novedades"
                onClick={onClose}
              >
                Novedades
              </Link>
              <Link
                className="hamburguer-menu__sublink"
                to="/libros"
                onClick={onClose}
              >
                Libros
              </Link>
              <Link
                className="hamburguer-menu__sublink"
                to="/fanzines"
                onClick={onClose}
              >
                Fanzines
              </Link>
            </div>

            <Link
              className="hamburguer-menu__link"
              to="/escritorxs"
              onClick={onClose}
            >
              Escritorxs
            </Link>
            <Link
              className="hamburguer-menu__link"
              to="/nosotrxs"
              onClick={onClose}
            >
              Nosotrxs
            </Link>
            <Link
              className="hamburguer-menu__link"
              to="/contacto"
              onClick={onClose}
            >
              Contacto
            </Link>
          </nav>

          <div className="hamburguer-menu__footer">
            {!isAuthenticated ? (
              <Link
                to="/login"
                className="hamburguer-menu__auth-btn"
                onClick={onClose}
              >
                Iniciar sesión
              </Link>
            ) : (
              <button
                className="hamburguer-menu__logout"
                onClick={handleLogoutClick}
              >
                Cerrar sesión
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};

export { HamburguerMenu };