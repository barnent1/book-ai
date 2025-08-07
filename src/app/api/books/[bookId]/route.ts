import { NextRequest, NextResponse } from 'next/server'
import { validateSessionMiddleware } from '../../../../lib/auth/middleware'
import { 
  getBookById, 
  updateBook, 
  deleteBook,
  updateBookAccess 
} from '../../../../lib/books/operations'
import { updateBookSchema } from '../../../../lib/books/validation'

interface RouteParams {
  params: {
    bookId: string
  }
}

// GET /api/books/[bookId] - Get detailed book information
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await validateSessionMiddleware(request)
    if (!authResult.isAuthenticated || !authResult.user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }

    const { bookId } = params

    if (!bookId) {
      return NextResponse.json(
        { error: 'Book ID is required' },
        { status: 400 }
      )
    }

    const book = await getBookById(authResult.user.id, bookId)

    if (!book) {
      return NextResponse.json(
        { error: 'Book not found or you do not have permission to access it' },
        { status: 404 }
      )
    }

    // Update last accessed time
    await updateBookAccess(authResult.user.id, bookId)

    return NextResponse.json(
      { book },
      { status: 200 }
    )
  } catch (error: any) {
    console.error(`GET /api/books/${params.bookId} error:`, error)
    return NextResponse.json(
      { error: 'Failed to retrieve book' },
      { status: 500 }
    )
  }
}

// PUT /api/books/[bookId] - Update book information and settings
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await validateSessionMiddleware(request)
    if (!authResult.isAuthenticated || !authResult.user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }

    const { bookId } = params

    if (!bookId) {
      return NextResponse.json(
        { error: 'Book ID is required' },
        { status: 400 }
      )
    }

    const body = await request.json()

    // Validate request body
    const validatedData = updateBookSchema.parse(body)

    const updatedBook = await updateBook(authResult.user.id, bookId, validatedData)

    if (!updatedBook) {
      return NextResponse.json(
        { error: 'Book not found or you do not have permission to update it' },
        { status: 404 }
      )
    }

    return NextResponse.json(
      { 
        success: true,
        book: updatedBook,
        message: 'Book updated successfully'
      },
      { status: 200 }
    )
  } catch (error: any) {
    console.error(`PUT /api/books/${params.bookId} error:`, error)
    
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to update book' },
      { status: 500 }
    )
  }
}

// DELETE /api/books/[bookId] - Delete a book and all associated data
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await validateSessionMiddleware(request)
    if (!authResult.isAuthenticated || !authResult.user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }

    const { bookId } = params

    if (!bookId) {
      return NextResponse.json(
        { error: 'Book ID is required' },
        { status: 400 }
      )
    }

    const deleted = await deleteBook(authResult.user.id, bookId)

    if (!deleted) {
      return NextResponse.json(
        { error: 'Book not found or you do not have permission to delete it' },
        { status: 404 }
      )
    }

    return NextResponse.json(
      { 
        success: true,
        message: 'Book deleted successfully'
      },
      { status: 200 }
    )
  } catch (error: any) {
    console.error(`DELETE /api/books/${params.bookId} error:`, error)
    return NextResponse.json(
      { error: 'Failed to delete book' },
      { status: 500 }
    )
  }
}