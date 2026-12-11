/**
 * Tipos de libros - Mapeo 1:1 con backend
 * @module types/book
 */

/** Libro - coincide con IBook del backend */
export interface Book {
  _id: string;
  img: string;
  isbn: string;
  title: string;
  lastName: string;
  firstName: string;
  editorial: string;
  price: number;
  stock: number;
  usado: boolean;
  latestBook: boolean;
  fanzine: boolean;
  showInHome: boolean;
  homeOrder: number | null;
  description: string;
  url: string;
  createdAt: string;
  updatedAt: string;
}

/** Campos para crear libro - coincide con AddBookBody */
export interface CreateBookInput {
  img: string;
  isbn: string;
  title: string;
  lastName: string;
  firstName: string;
  editorial: string;
  price: number;
  stock: number;
  usado: boolean;
  latestBook: boolean;
  fanzine: boolean;
  showInHome: boolean;
  homeOrder: number | null;
  description: string;
  url: string;
}

/** Campos para actualizar - coincide con UpdateBookBody */
export type UpdateBookInput = Partial<CreateBookInput>;

/** Respuesta de lista de libros */
export interface BooksResponse {
  success: true;
  message: string;
  data: Book[];
}

/** Metadatos de una respuesta paginada */
export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

/** Respuesta paginada de libros */
export interface PaginatedBooksResponse {
  success: true;
  message: string;
  data: Book[];
  meta: PaginationMeta;
}

/** Respuesta de libro único */
export interface BookResponse {
  success: true;
  message: string;
  data: Book;
}

/** Filtros para GET /books */
export interface BookFilters {
  usado?: boolean;
  fanzine?: boolean;
  latestBook?: boolean;
  showInHome?: boolean;
}

/** Query de búsqueda */
export interface SearchQuery {
  term: string;
}