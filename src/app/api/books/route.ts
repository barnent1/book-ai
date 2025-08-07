import { NextRequest, NextResponse } from 'next/server'
import { validateSessionMiddleware } from '../../../lib/auth/middleware'
import { 
  getUserBooks, 
  createBook,
  updateBookAccess 
} from '../../../lib/books/operations'
import { 
  createBookSchema,
  getBooksQuerySchema 
} from '../../../lib/books/validation'

// GET /api/books - Retrieve all books for authenticated user
export async function GET(request: NextRequest) {
  try {
    const authResult = await validateSessionMiddleware(request)
    if (!authResult.isAuthenticated || !authResult.user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const queryParams = {
      status: searchParams.get('status') || undefined,
      limit: parseInt(searchParams.get('limit') || '50'),
      offset: parseInt(searchParams.get('offset') || '0'),
      search: searchParams.get('search') || undefined,
      sortBy: searchParams.get('sortBy') || 'updatedAt',
      sortOrder: (searchParams.get('sortOrder') || 'desc') as 'asc' | 'desc'
    }

    // Validate query parameters
    const validatedParams = getBooksQuerySchema.parse(queryParams)

    const result = await getUserBooks(authResult.user.id, validatedParams)

    return NextResponse.json(result, { status: 200 })
  } catch (error: any) {
    console.error('GET /api/books error:', error)
    
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to retrieve books' },
      { status: 500 }
    )
  }
}

// POST /api/books - Create a new book project
export async function POST(request: NextRequest) {
  try {
    const authResult = await validateSessionMiddleware(request)
    if (!authResult.isAuthenticated || !authResult.user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      )
    }

    const body = await request.json()

    // Validate request body
    const validatedData = createBookSchema.parse(body)

    const newBook = await createBook(authResult.user.id, validatedData)

    return NextResponse.json(
      { 
        success: true,
        book: newBook,
        message: 'Book created successfully'
      },
      { status: 201 }
    )
  } catch (error: any) {
    console.error('POST /api/books error:', error)
    
    if (error.name === 'ZodError') {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to create book' },
      { status: 500 }
    )
  }
}