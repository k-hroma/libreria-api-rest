import type { Request, Response, NextFunction } from "express";
import { Book } from "../models/bookModel.js";
import type { IBook } from "../types/bookInterface.js";

const DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 100;

interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

interface PaginatedBooksResponse {
  success: boolean;
  message: string;
  data: IBook[];
  meta: PaginationMeta;
}

interface PaginatedBooksQuery {
  page?: string;
  limit?: string;
  usado?: string;
  fanzine?: string;
  latestBook?: string;
  showInHome?: string;
}

const parsePositiveInteger = (
  value: string | undefined,
  defaultValue: number
): number | null => {
  if (value === undefined) {
    return defaultValue;
  }

  if (!/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const parsedValue = Number(value);

  return Number.isSafeInteger(parsedValue) ? parsedValue : null;
};

const getPaginatedBooks = async (
  req: Request<{}, {}, {}, PaginatedBooksQuery>,
  res: Response<PaginatedBooksResponse>,
  next: NextFunction
): Promise<void> => {
  try {
    const page = parsePositiveInteger(req.query.page, 1);
    const limit = parsePositiveInteger(req.query.limit, DEFAULT_PAGE_SIZE);

    if (
      page === null ||
      limit === null ||
      limit > MAX_PAGE_SIZE ||
      !Number.isSafeInteger((page - 1) * limit)
    ) {
      res.status(400).json({
        success: false,
        message: `page must be a positive integer and limit must be between 1 and ${MAX_PAGE_SIZE}`,
        data: [],
        meta: {
          page: 1,
          limit: DEFAULT_PAGE_SIZE,
          totalItems: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      });
      return;
    }

    const filter: Record<string, boolean> = {};

    if (req.query.usado !== undefined) {
      filter.usado = req.query.usado === "true";
    }
    if (req.query.fanzine !== undefined) {
      filter.fanzine = req.query.fanzine === "true";
    }
    if (req.query.latestBook !== undefined) {
      filter.latestBook = req.query.latestBook === "true";
    }
    if (req.query.showInHome !== undefined) {
      filter.showInHome = req.query.showInHome === "true";
    }

    const [books, totalItems] = await Promise.all([
      Book.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<IBook[]>(),
      Book.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(totalItems / limit);

    res.status(200).json({
      success: true,
      message: books.length > 0 ? "Books retrieved successfully" : "No books found",
      data: books,
      meta: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  } catch (error: unknown) {
    next(error);
  }
};

export { getPaginatedBooks };