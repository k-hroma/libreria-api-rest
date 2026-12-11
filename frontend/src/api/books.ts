/**
 * Endpoints de libros
 * @module api/books
 */

import { httpClient } from './client';
import { cache, TTL, KEYS } from '../utils/dataCache';
import type {
  Book,
  BooksResponse,
  PaginatedBooksResponse,
  BookResponse,
  CreateBookInput,
  UpdateBookInput,
  BookFilters,
} from '../types';

const DEFAULT_PAGE_SIZE = 24;

// ─── Helpers de clave ─────────────────────────────────────────────────────────

function booksListKey(filters?: BookFilters): string {
  if (!filters || Object.keys(filters).length === 0) {
    return `${KEYS.BOOKS}list:all`;
  }

  const sorted = Object.fromEntries(
    Object.entries(filters).sort(([a], [b]) => a.localeCompare(b))
  );

  return `${KEYS.BOOKS}list:${JSON.stringify(sorted)}`;
}

function booksPageKey(
  filters: BookFilters | undefined,
  page: number,
  limit: number,
): string {
  return `${booksListKey(filters)}:page:${page}:limit:${limit}`;
}

function bookIdKey(id: string): string {
  return `${KEYS.BOOKS}id:${id}`;
}

function bookAuthorKey(lastName: string, firstName: string): string {
  return `${KEYS.BOOKS}author:${lastName.toLowerCase()}:${firstName.toLowerCase()}`;
}

function appendFilters(params: URLSearchParams, filters?: BookFilters): void {
  if (filters?.fanzine !== undefined) {
    params.append('fanzine', String(filters.fanzine));
  }
  if (filters?.latestBook !== undefined) {
    params.append('latestBook', String(filters.latestBook));
  }
  if (filters?.showInHome !== undefined) {
    params.append('showInHome', String(filters.showInHome));
  }
  if (filters?.usado !== undefined) {
    params.append('usado', String(filters.usado));
  }
}

// ─── Reads ────────────────────────────────────────────────────────────────────

/**
 * Obtiene todos los libros. Se mantiene para los consumidores que todavía
 * no migraron al endpoint paginado.
 */
export const getBooks = async (filters?: BookFilters): Promise<Book[]> => {
  const key = booksListKey(filters);
  const cached = cache.get<Book[]>(key);
  if (cached) return cached;

  const params = new URLSearchParams();
  appendFilters(params, filters);

  const query = params.toString() ? `?${params.toString()}` : '';
  const response = await httpClient<BooksResponse>(`/books${query}`);

  cache.set(key, response.data, TTL.LIST);
  return response.data;
};

/**
 * Obtiene una página de libros y la cachea por filtros, página y límite.
 */
export const getBooksPage = async (
  filters?: BookFilters,
  page = 1,
  limit = DEFAULT_PAGE_SIZE,
): Promise<PaginatedBooksResponse> => {
  const key = booksPageKey(filters, page, limit);
  const cached = cache.get<PaginatedBooksResponse>(key);
  if (cached) return cached;

  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  appendFilters(params, filters);

  const response = await httpClient<PaginatedBooksResponse>(
    `/books/page?${params.toString()}`,
  );

  cache.set(key, response, TTL.LIST);
  return response;
};

/**
 * Obtiene un libro por ID.
 */
export const getBookById = async (id: string): Promise<Book> => {
  const key = bookIdKey(id);
  const cached = cache.get<Book>(key);
  if (cached) return cached;

  const response = await httpClient<BookResponse>(`/books/${id}`);
  cache.set(key, response.data, TTL.ITEM);
  return response.data;
};

/**
 * Obtiene libros por nombre y apellido del autor.
 */
export const getBooksByAuthor = async (
  lastName: string,
  firstName: string,
): Promise<Book[]> => {
  const key = bookAuthorKey(lastName, firstName);
  const cached = cache.get<Book[]>(key);
  if (cached) return cached;

  const params = new URLSearchParams({ lastName, firstName });
  const response = await httpClient<BooksResponse>(
    `/books/author?${params.toString()}`,
  );

  cache.set(key, response.data, TTL.LIST);
  return response.data;
};

/**
 * Obtiene libros por categoría específica.
 * Delega a getBooks → hereda su caché.
 */
export const getBooksByCategory = async (
  category: 'usado' | 'latestBook' | 'fanzine' | 'showInHome' | 'all',
): Promise<Book[]> => {
  const filters: BookFilters = { [category]: true };
  return getBooks(filters);
};

// ─── Búsqueda ─────────────────────────────────────────────────────────────────

/**
 * Busca libros por término. No se cachea.
 */
export const searchBooks = async (term: string): Promise<Book[]> => {
  const response = await httpClient<BooksResponse>(
    `/books/search?term=${encodeURIComponent(term)}`,
  );
  return response.data;
};

// ─── Mutaciones ───────────────────────────────────────────────────────────────

/**
 * Crea un libro e invalida las entradas relacionadas.
 */
export const createBook = async (book: CreateBookInput): Promise<Book> => {
  const response = await httpClient<BookResponse>('/books', {
    method: 'POST',
    body: JSON.stringify(book),
  });

  cache.invalidatePrefix(KEYS.BOOKS);
  return response.data;
};

/**
 * Actualiza un libro e invalida las entradas relacionadas.
 */
export const updateBook = async (
  id: string,
  updates: UpdateBookInput,
): Promise<Book> => {
  const response = await httpClient<BookResponse>(`/books/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });

  cache.invalidatePrefix(KEYS.BOOKS);
  return response.data;
};

/**
 * Elimina un libro e invalida las entradas relacionadas.
 */
export const deleteBook = async (id: string): Promise<void> => {
  await httpClient(`/books/${id}`, { method: 'DELETE' });
  cache.invalidatePrefix(KEYS.BOOKS);
};