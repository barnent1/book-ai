import { z } from 'zod'

// Book status enum
export const BookStatus = {
  DRAFT: 'draft',
  OUTLINE: 'outline', 
  WRITING: 'writing',
  COMPLETED: 'completed'
} as const

export type BookStatusType = typeof BookStatus[keyof typeof BookStatus]

// Base book validation schema
export const createBookSchema = z.object({
  title: z.string()
    .min(1, 'Title is required')
    .max(500, 'Title must be 500 characters or less'),
  description: z.string()
    .max(2000, 'Description must be 2000 characters or less')
    .optional()
    .nullable(),
  genre: z.string()
    .max(100, 'Genre must be 100 characters or less')
    .optional()
    .nullable(),
  targetWordCount: z.number()
    .int('Target word count must be a whole number')
    .min(1, 'Target word count must be at least 1')
    .max(1000000, 'Target word count must be 1,000,000 or less')
    .optional()
    .nullable(),
  // Settings fields that get stored separately
  writingStyle: z.string()
    .max(1000, 'Writing style must be 1000 characters or less')
    .optional()
    .nullable(),
  targetAudience: z.string()
    .max(200, 'Target audience must be 200 characters or less')
    .optional()
    .nullable(),
  tone: z.string()
    .max(100, 'Tone must be 100 characters or less')
    .optional()
    .nullable(),
}).strict()

// Update book schema - all fields optional except validation
export const updateBookSchema = z.object({
  title: z.string()
    .min(1, 'Title cannot be empty')
    .max(500, 'Title must be 500 characters or less')
    .optional(),
  description: z.string()
    .max(2000, 'Description must be 2000 characters or less')
    .optional()
    .nullable(),
  genre: z.string()
    .max(100, 'Genre must be 100 characters or less')
    .optional()
    .nullable(),
  targetWordCount: z.number()
    .int('Target word count must be a whole number')
    .min(1, 'Target word count must be at least 1')
    .max(1000000, 'Target word count must be 1,000,000 or less')
    .optional()
    .nullable(),
  status: z.enum(['draft', 'outline', 'writing', 'completed'])
    .optional(),
  currentWordCount: z.number()
    .int('Current word count must be a whole number')
    .min(0, 'Current word count cannot be negative')
    .optional(),
  // Settings fields
  writingStyle: z.string()
    .max(1000, 'Writing style must be 1000 characters or less')
    .optional()
    .nullable(),
  targetAudience: z.string()
    .max(200, 'Target audience must be 200 characters or less')
    .optional()
    .nullable(),
  tone: z.string()
    .max(100, 'Tone must be 100 characters or less')
    .optional()
    .nullable(),
}).strict()

// Query parameters schema for GET /api/books
export const getBooksQuerySchema = z.object({
  status: z.enum(['draft', 'outline', 'writing', 'completed']).optional(),
  limit: z.number()
    .int()
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit cannot exceed 100')
    .default(50),
  offset: z.number()
    .int()
    .min(0, 'Offset cannot be negative')
    .default(0),
  search: z.string()
    .max(200, 'Search query must be 200 characters or less')
    .optional(),
  sortBy: z.enum(['title', 'createdAt', 'updatedAt', 'lastAccessed'])
    .default('updatedAt'),
  sortOrder: z.enum(['asc', 'desc'])
    .default('desc'),
}).transform((data) => {
  // Parse string numbers from query params if needed
  if (typeof data.limit === 'string') {
    data.limit = parseInt(data.limit, 10) || 50
  }
  if (typeof data.offset === 'string') {
    data.offset = parseInt(data.offset, 10) || 0
  }
  return data
})

// Book response type
export type BookResponse = {
  id: string
  title: string
  description?: string | null
  genre?: string | null
  status: BookStatusType
  currentWordCount: number
  targetWordCount?: number | null
  createdAt: string
  updatedAt: string
  lastAccessed?: string
  settings?: {
    writingStyle?: string | null
    targetAudience?: string | null
    tone?: string | null
    contextSummary?: string | null
  }
}

// Book list response type
export type BooksListResponse = {
  books: BookResponse[]
  total: number
  limit: number
  offset: number
}

// Book statistics type
export type BookStats = {
  currentWordCount: number
  targetWordCount?: number | null
  progress: number
  status: BookStatusType
  chaptersCount: number
  researchItemsCount: number
  outlinesCount: number
  lastUpdated: string
  createdAt: string
}

// Validation helper functions
export function validateBookStatus(status: string): status is BookStatusType {
  return Object.values(BookStatus).includes(status as BookStatusType)
}

export function calculateProgress(current: number, target?: number | null): number {
  if (!target || target <= 0) return 0
  return Math.min(current / target, 1)
}

export function validateBookAccess(bookUserId: string, requestUserId: string): boolean {
  return bookUserId === requestUserId
}

// Error messages
export const BookErrors = {
  NOT_FOUND: 'Book not found or you do not have permission to access it',
  UNAUTHORIZED: 'You do not have permission to perform this action on this book',
  INVALID_ID: 'Invalid book ID format',
  VALIDATION_ERROR: 'Validation error in book data',
  DELETE_ERROR: 'Failed to delete book',
  UPDATE_ERROR: 'Failed to update book',
  CREATE_ERROR: 'Failed to create book',
} as const

// Database query helpers
export function buildBookWhereClause(userId: string, bookId?: string) {
  const conditions: any[] = [{ userId }]
  
  if (bookId) {
    conditions.push({ id: bookId })
  }
  
  return conditions
}

export function buildBookOrderByClause(sortBy: string, sortOrder: 'asc' | 'desc') {
  const column = sortBy as keyof typeof BookStatus
  return sortOrder === 'desc' ? { [column]: 'desc' } : { [column]: 'asc' }
}