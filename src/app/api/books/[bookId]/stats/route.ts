import { NextRequest, NextResponse } from 'next/server'
import { validateSessionMiddleware } from '../../../../../lib/auth/middleware'
import { getBookStats } from '../../../../../lib/books/operations'

interface RouteParams {
  params: {
    bookId: string
  }
}

// GET /api/books/[bookId]/stats - Get book statistics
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

    const stats = await getBookStats(authResult.user.id, bookId)

    if (!stats) {
      return NextResponse.json(
        { error: 'Book not found or you do not have permission to access it' },
        { status: 404 }
      )
    }

    return NextResponse.json(
      { stats },
      { status: 200 }
    )
  } catch (error: any) {
    console.error(`GET /api/books/${params.bookId}/stats error:`, error)
    return NextResponse.json(
      { error: 'Failed to retrieve book statistics' },
      { status: 500 }
    )
  }
}