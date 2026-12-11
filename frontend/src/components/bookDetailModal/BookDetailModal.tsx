/**
 * BookDetailModal - Modal de detalle de libro
 * @module components/bookDetailModal/BookDetailModal
 */

import { useEffect, useRef, useState } from 'react';
import type { Book } from '../../types/book';
import { getBookColors } from '../../utils/bookColors';
import { optimizeImageUrl } from '../../utils/cloudinaryHelpers';
import '../../styles/components/book-detail-modal.css';

const MODAL_W = 300;
const MODAL_H = 450;
const FOCUSABLE_SELECTOR =
  'a[href], area[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface BookDetailModalProps {
  book: Book | null;
  colorIndex?: number;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: () => void;
  isInCart: boolean;
}

export const BookDetailModal = ({
  book,
  colorIndex = 0,
  isOpen,
  onClose,
  onAddToCart,
  isInCart,
}: BookDetailModalProps) => {
  const [imgLoaded, setImgLoaded] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const modal = modalRef.current;

    if (!isOpen || !book || !modal) {
      return;
    }

    const previouslyFocusedElement =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusableElements =
      modal.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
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
        modal.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);

      if (currentFocusableElements.length === 0) {
        event.preventDefault();
        modal.focus();
        return;
      }

      const firstElement = currentFocusableElements[0];
      const lastElement =
        currentFocusableElements[currentFocusableElements.length - 1];
      const focusIsOutsideModal = !modal.contains(document.activeElement);

      if (
        event.shiftKey &&
        (document.activeElement === firstElement || focusIsOutsideModal)
      ) {
        event.preventDefault();
        lastElement.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === lastElement || focusIsOutsideModal)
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
  }, [book, isOpen, onClose]);

  if (!isOpen || !book) return null;

  const { bgColor, borderColor } = getBookColors(colorIndex);
  const imgSrc = optimizeImageUrl(book.img, {
    width: MODAL_W,
    height: MODAL_H,
    quality: 'auto:good',
  });
  const imgSrc2x = optimizeImageUrl(book.img, {
    width: MODAL_W * 2,
    height: MODAL_H * 2,
    quality: 'auto:good',
  });
  const imgSrcSet = `${imgSrc} 1x, ${imgSrc2x} 2x`;

  const buttonText = isInCart ? 'En carrito' : book.stock === 0 ? 'Sin stock' : 'Agregar';
  const buttonDisabled = isInCart || book.stock === 0;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={modalRef}
        className="modal-container"
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-modal-title"
        aria-describedby="book-modal-description"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Cerrar detalle del libro"
        >
          ×
        </button>

        <div className="modal-content">
          <div className="modal-image-section">
            <div
              className="modal-image-border"
              style={{
                backgroundColor: bgColor,
                border: `10px solid ${borderColor}`,
              }}
            >
              <div className="modal-image-wrapper">
                {!imgLoaded && (
                  <div
                    className="modal-image-skeleton"
                    aria-hidden="true"
                    style={{ width: MODAL_W, height: MODAL_H }}
                  />
                )}
                <img
                  src={imgSrc}
                  srcSet={imgSrcSet}
                  sizes={`${MODAL_W}px`}
                  alt={book.title}
                  className="modal-image"
                  width={MODAL_W}
                  height={MODAL_H}
                  loading="eager"
                  decoding="sync"
                  fetchPriority="high"
                  style={{
                    aspectRatio: '2/3',
                    objectFit: 'contain',
                    display: imgLoaded ? 'block' : 'none',
                  }}
                  onLoad={() => setImgLoaded(true)}
                />
              </div>
            </div>
          </div>

          <div className="modal-info-section">
            <div className="modal-header">
              <span className="modal-category">Impresos // Libro</span>
              <h2 className="modal-title" id="book-modal-title">
                {book.title}
              </h2>
              <p className="modal-author">
                {book.firstName} {book.lastName}
              </p>
            </div>

            <div className="modal-price-section">
              <div>
                <span className="modal-price">
                  ${book.price.toLocaleString('es-ES')}
                </span>
              </div>
              <div className="btn-container">
                <button
                  type="button"
                  className={`modal-interest-btn ${isInCart ? 'in-cart' : ''} ${book.stock === 0 ? 'no-stock' : ''
                    }`}
                  onClick={onAddToCart}
                  disabled={buttonDisabled}
                  aria-label={
                    isInCart
                      ? `${book.title} ya está en el carrito`
                      : book.stock === 0
                        ? `${book.title} sin stock`
                        : `Agregar ${book.title} al carrito`
                  }
                >
                  {buttonText}
                </button>
              </div>
            </div>

            <div className="modal-metadata">
              <div className="metadata-item">
                <span className="metadata-label">ISBN:</span>
                <span className="metadata-value">
                  {book.isbn || 'No disponible'}
                </span>
              </div>
              <div className="metadata-item">
                <span className="metadata-label">Editorial:</span>
                <span className="metadata-value">
                  {book.editorial || 'Rara Avis'}
                </span>
              </div>
            </div>

            <div className="modal-description">
              <h3 className="description-label">Descripción:</h3>
              <div className="description-text" id="book-modal-description">
                <p>{book.description || 'Descripción no disponible.'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};