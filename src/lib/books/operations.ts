import { db } from '../db'
import { books, bookSettings, researchItems, outlines, chapters } from '../db/schema'
import { eq, and, desc, asc, like, count, sql } from 'drizzle-orm'
import { 
  type BookResponse, 
  type BooksListResponse, 
  type BookStats,
  type BookStatusType,
  calculateProgress 
} from './validation'

/**
 * Get all books for a user with filtering and pagination
 */
export async function getUserBooks(
  userId: string,
  filters: {
    status?: BookStatusType
    limit: number
    offset: number
    search?: string
    sortBy: string
    sortOrder: 'asc' | 'desc'
  }
): Promise<BooksListResponse> {
  try {
    // Build conditions array
    const conditions: any[] = [eq(books.userId, userId)]
    
    if (filters.status) {
      conditions.push(eq(books.status, filters.status))
    }
    
    if (filters.search) {
      conditions.push(like(books.title, `%${filters.search}%`))
    }

    // Apply sorting
    const validColumns = {
      'id': books.id,
      'title': books.title,
      'status': books.status,
      'createdAt': books.createdAt,
      'updatedAt': books.updatedAt,
      'lastAccessed': books.lastAccessed,
      'currentWordCount': books.currentWordCount,
      'targetWordCount': books.targetWordCount,
    }
    const orderColumn = validColumns[filters.sortBy as keyof typeof validColumns] || books.updatedAt
    const orderByClause = filters.sortOrder === 'desc' ? desc(orderColumn) : asc(orderColumn)

    const userBooks = await db
      .select({
        id: books.id,
        title: books.title,
        description: books.description,
        genre: books.genre,
        status: books.status,
        currentWordCount: books.currentWordCount,
        targetWordCount: books.targetWordCount,
        createdAt: books.createdAt,
        updatedAt: books.updatedAt,
        lastAccessed: books.lastAccessed,
      })
      .from(books)
      .where(and(...conditions))
      .orderBy(orderByClause)
      .limit(filters.limit)
      .offset(filters.offset)

    // Get total count for pagination using same conditions
    const [{ count: totalCount }] = await db
      .select({ count: count() })
      .from(books)
      .where(and(...conditions))

    return {
      books: userBooks.map(book => ({
        ...book,
        status: book.status as BookStatusType,
        currentWordCount: book.currentWordCount || 0,
        targetWordCount: book.targetWordCount || 50000,
        createdAt: book.createdAt?.toISOString() || '',
        updatedAt: book.updatedAt?.toISOString() || '',
        lastAccessed: book.lastAccessed?.toISOString(),
      })),
      total: totalCount,
      limit: filters.limit,
      offset: filters.offset,
    }
  } catch (error) {
    console.error('Error fetching user books:', error)
    throw new Error('Failed to fetch books')
  }
}

/**
 * Get a single book by ID with settings
 */
export async function getBookById(userId: string, bookId: string): Promise<BookResponse | null> {
  try {
    const [book] = await db
      .select({
        id: books.id,
        title: books.title,
        description: books.description,
        genre: books.genre,
        status: books.status,
        currentWordCount: books.currentWordCount,
        targetWordCount: books.targetWordCount,
        createdAt: books.createdAt,
        updatedAt: books.updatedAt,
        lastAccessed: books.lastAccessed,
        // Settings
        writingStyle: bookSettings.writingStyle,
        targetAudience: bookSettings.targetAudience,
        tone: bookSettings.tone,
        contextSummary: bookSettings.contextSummary,
      })
      .from(books)
      .leftJoin(bookSettings, eq(books.id, bookSettings.bookId))
      .where(and(eq(books.id, bookId), eq(books.userId, userId)))

    if (!book) {
      return null
    }

    return {
      ...book,
      status: book.status as BookStatusType,
      currentWordCount: book.currentWordCount || 0,
      targetWordCount: book.targetWordCount || 50000,
      createdAt: book.createdAt?.toISOString() || '',
      updatedAt: book.updatedAt?.toISOString() || '',
      lastAccessed: book.lastAccessed?.toISOString(),
      settings: {
        writingStyle: book.writingStyle,
        targetAudience: book.targetAudience,
        tone: book.tone,
        contextSummary: book.contextSummary,
      },
    }
  } catch (error) {
    console.error('Error fetching book by ID:', error)
    throw new Error('Failed to fetch book')
  }
}

/**
 * Create a new book with settings
 */
export async function createBook(
  userId: string,
  bookData: {
    title: string
    description?: string | null
    genre?: string | null
    targetWordCount?: number | null
    writingStyle?: string | null
    targetAudience?: string | null
    tone?: string | null
  }
): Promise<BookResponse> {
  try {
    const { writingStyle, targetAudience, tone, ...bookFields } = bookData

    // Create the book
    const [newBook] = await db
      .insert(books)
      .values({
        userId,
        ...bookFields,
        status: 'draft',
        currentWordCount: 0,
      })
      .returning()

    // Create book settings if any settings were provided
    if (writingStyle || targetAudience || tone) {
      await db.insert(bookSettings).values({
        bookId: newBook.id,
        writingStyle,
        targetAudience,
        tone,
      })
    }

    // Update last accessed time
    await db
      .update(books)
      .set({ lastAccessed: new Date() })
      .where(eq(books.id, newBook.id))

    return {
      ...newBook,
      status: newBook.status as BookStatusType,
      currentWordCount: newBook.currentWordCount || 0,
      targetWordCount: newBook.targetWordCount || 50000,
      createdAt: newBook.createdAt?.toISOString() || '',
      updatedAt: newBook.updatedAt?.toISOString() || '',
      lastAccessed: new Date().toISOString(),
      settings: {
        writingStyle,
        targetAudience,
        tone,
        contextSummary: null,
      },
    }
  } catch (error) {
    console.error('Error creating book:', error)
    throw new Error('Failed to create book')
  }
}

/**
 * Update a book and its settings
 */
export async function updateBook(
  userId: string,
  bookId: string,
  updateData: {
    title?: string
    description?: string | null
    genre?: string | null
    targetWordCount?: number | null
    status?: BookStatusType
    currentWordCount?: number
    writingStyle?: string | null
    targetAudience?: string | null
    tone?: string | null
  }
): Promise<BookResponse | null> {
  try {
    // Verify book exists and belongs to user
    const existingBook = await getBookById(userId, bookId)
    if (!existingBook) {
      return null
    }

    const { writingStyle, targetAudience, tone, ...bookFields } = updateData

    // Update book fields
    if (Object.keys(bookFields).length > 0) {
      await db
        .update(books)
        .set({
          ...bookFields,
          updatedAt: new Date(),
          lastAccessed: new Date(),
        })
        .where(and(eq(books.id, bookId), eq(books.userId, userId)))
    }

    // Update settings if any settings fields are provided
    if (writingStyle !== undefined || targetAudience !== undefined || tone !== undefined) {
      // Check if settings record exists
      const [existingSettings] = await db
        .select({ 
          id: bookSettings.id,
          writingStyle: bookSettings.writingStyle,
          targetAudience: bookSettings.targetAudience,
          tone: bookSettings.tone
        })
        .from(bookSettings)
        .where(eq(bookSettings.bookId, bookId))

      if (existingSettings) {
        // Update existing settings
        await db
          .update(bookSettings)
          .set({
            writingStyle: writingStyle !== undefined ? writingStyle : existingSettings.writingStyle,
            targetAudience: targetAudience !== undefined ? targetAudience : existingSettings.targetAudience,
            tone: tone !== undefined ? tone : existingSettings.tone,
            updatedAt: new Date(),
          })
          .where(eq(bookSettings.bookId, bookId))
      } else {
        // Create new settings record
        await db.insert(bookSettings).values({
          bookId,
          writingStyle,
          targetAudience,
          tone,
        })
      }
    }

    // Return updated book
    return await getBookById(userId, bookId)
  } catch (error) {
    console.error('Error updating book:', error)
    throw new Error('Failed to update book')
  }
}

/**
 * Delete a book and all associated data
 */
export async function deleteBook(userId: string, bookId: string): Promise<boolean> {
  try {
    // Verify book exists and belongs to user
    const existingBook = await getBookById(userId, bookId)
    if (!existingBook) {
      return false
    }

    // Delete the book (cascade deletes should handle related data)
    const result = await db
      .delete(books)
      .where(and(eq(books.id, bookId), eq(books.userId, userId)))
      .returning({ id: books.id })

    return result.length > 0
  } catch (error) {
    console.error('Error deleting book:', error)
    throw new Error('Failed to delete book')
  }
}

/**
 * Get book statistics
 */
export async function getBookStats(userId: string, bookId: string): Promise<BookStats | null> {
  try {
    // Verify book exists and belongs to user
    const book = await getBookById(userId, bookId)
    if (!book) {
      return null
    }

    // Get related counts
    const [chaptersCount] = await db
      .select({ count: count() })
      .from(chapters)
      .where(eq(chapters.bookId, bookId))

    const [researchCount] = await db
      .select({ count: count() })
      .from(researchItems)
      .where(eq(researchItems.bookId, bookId))

    const [outlinesCount] = await db
      .select({ count: count() })
      .from(outlines)
      .where(eq(outlines.bookId, bookId))

    return {
      currentWordCount: book.currentWordCount,
      targetWordCount: book.targetWordCount,
      progress: calculateProgress(book.currentWordCount, book.targetWordCount),
      status: book.status,
      chaptersCount: chaptersCount.count,
      researchItemsCount: researchCount.count,
      outlinesCount: outlinesCount.count,
      lastUpdated: book.updatedAt,
      createdAt: book.createdAt,
    }
  } catch (error) {
    console.error('Error fetching book stats:', error)
    throw new Error('Failed to fetch book statistics')
  }
}

/**
 * Update book last accessed time
 */
export async function updateBookAccess(userId: string, bookId: string): Promise<void> {
  try {
    await db
      .update(books)
      .set({ lastAccessed: new Date() })
      .where(and(eq(books.id, bookId), eq(books.userId, userId)))
  } catch (error) {
    console.error('Error updating book access time:', error)
    // Don't throw error for access time updates - it's not critical
  }
}