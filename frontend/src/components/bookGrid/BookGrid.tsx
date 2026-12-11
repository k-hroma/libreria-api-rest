/**
 * BookGrid - Componente reutilizable para grillas de libros
 * @module components/bookGrid/BookGrid
 */

import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getBooks, getBooksPage } from '../../api';
import { useCart } from '../../hooks/useCart';
import { useModal } from '../../hooks/useModal';
import { BookCard } from '../bookCard/BookCard';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { optimizeImageUrl } from '../../utils/cloudinaryHelpers';
import type { Book, BookFilters } from '../../types/book';
import '../../styles/pages/public/grid-books.css';
import '../../styles/components/book-pagination.css';

const CARD_W = 130;
const CARD_H = 195;
const PAGE_SIZE = 24;

function preloadBookImages(books: Book[], count: number): () => void {
  const links: HTMLLinkElement[] = [];

  books.slice(0, count).forEach((book) => {
    if (!book.img) return;

    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = optimizeImageUrl(book.img, {
      width: CARD_W,
      height: CARD_H,
      quality: 'auto:good',
    });
    link.setAttribute('fetchpriority', 'high');
    document.head.appendChild(link);
    links.push(link);
  });

  return () => {
    links.forEach((link) => {
      if (document.head.contains(link)) {
        document.head.removeChild(link);
      }
    });
  };
}

interface BookGridProps {
  title: string;
  filter?: BookFilters;
  showBackLink?: boolean;
  maxItems?: number;
  sortFn?: (a: Book, b: Book) => number;
  preloadFirst?: number;
}

const BookGrid = ({
  title,
  filter,
  showBackLink = false,
  maxItems,
  sortFn,
  preloadFirst = 0,
}: BookGridProps) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const { addToCart, isInCart } = useCart();
  const { openModal } = useModal();

  const filterRef = useRef(filter);
  filterRef.current = filter;

  const sortFnRef = useRef(sortFn);
  sortFnRef.current = sortFn;

  const requestGenerationRef = useRef(0);
  const filterKey = JSON.stringify(filter ?? null);

  useEffect(() => {
    const requestGeneration = ++requestGenerationRef.current;
    let cancelled = false;

    const loadBooks = async (): Promise<void> => {
      setIsLoading(true);
      setError(null);
      setLoadMoreError(null);
      setIsLoadingMore(false);
      setBooks([]);
      setPage(1);
      setHasNextPage(false);

      try {
        if (maxItems !== undefined) {
          let data = await getBooks(filterRef.current);

          if (cancelled) return;

          if (sortFnRef.current) {
            data = [...data].sort(sortFnRef.current);
          }

          setBooks(data.slice(0, maxItems));
          return;
        }

        const response = await getBooksPage(
          filterRef.current,
          1,
          PAGE_SIZE,
        );

        if (cancelled) return;

        const data = sortFnRef.current
          ? [...response.data].sort(sortFnRef.current)
          : response.data;

        setBooks(data);
        setPage(response.meta.page);
        setHasNextPage(response.meta.hasNextPage);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Error al cargar los libros',
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    };

    void loadBooks();

    return () => {
      cancelled = true;
      if (requestGeneration === requestGenerationRef.current) {
        requestGenerationRef.current += 1;
      }
    };
  }, [filterKey, maxItems]);

  const loadMoreBooks = async (): Promise<void> => {
    if (isLoadingMore || !hasNextPage || maxItems !== undefined) {
      return;
    }

    const requestGeneration = requestGenerationRef.current;
    setIsLoadingMore(true);
    setLoadMoreError(null);

    try {
      const response = await getBooksPage(
        filterRef.current,
        page + 1,
        PAGE_SIZE,
      );

      if (requestGeneration !== requestGenerationRef.current) {
        return;
      }

      setBooks((currentBooks) => {
        const combined = [...currentBooks, ...response.data];
        return sortFnRef.current
          ? combined.sort(sortFnRef.current)
          : combined;
      });
      setPage(response.meta.page);
      setHasNextPage(response.meta.hasNextPage);
    } catch (err) {
      if (requestGeneration === requestGenerationRef.current) {
        setLoadMoreError(
          err instanceof Error
            ? err.message
            : 'Error al cargar más libros',
        );
      }
    } finally {
      if (requestGeneration === requestGenerationRef.current) {
        setIsLoadingMore(false);
      }
    }
  };

  useEffect(() => {
    if (books.length === 0 || preloadFirst === 0) return;
    return preloadBookImages(books, preloadFirst);
  }, [books, preloadFirst]);

  if (isLoading) {
    return (
      <div className="page-loading-container">
        <LoadingSpinner fullScreen={false} text="Cargando" />
      </div>
    );
  }

  if (error) return <div>{error}</div>;

  return (
    <section className="books-container">
      <div className="txt-section-container">
        <h2 className="section-title">{title}</h2>
        {showBackLink ? (
          <Link className="link-return" to="/">
            Volver
          </Link>
        ) : (
          <Link className="link-return" to="/novedades">
            Ver más →
          </Link>
        )}
      </div>

      <div className="grid-container">
        {books.length === 0 ? (
          <p className="link-return">No hay libros disponibles.</p>
        ) : (
          books.map((book, index) => (
            <BookCard
              key={book._id}
              index={index}
              book={book}
              isInCart={isInCart(book._id)}
              onAddToCart={() => addToCart(book)}
              onViewMore={() => openModal(book, index)}
            />
          ))
        )}
      </div>

      {hasNextPage && maxItems === undefined && (
        <div className="book-pagination">
          {loadMoreError && (
            <p className="book-pagination__error" role="alert">
              {loadMoreError}
            </p>
          )}
          <button
            type="button"
            className="book-pagination__button"
            onClick={() => void loadMoreBooks()}
            disabled={isLoadingMore}
          >
            {isLoadingMore ? 'Cargando...' : 'Cargar más libros'}
          </button>
        </div>
      )}
    </section>
  );
};

export { BookGrid };