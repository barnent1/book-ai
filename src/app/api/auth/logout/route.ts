import { NextRequest } from 'next/server'
import { withAuth, createErrorResponse, createSuccessResponse } from '@/lib/auth/middleware'
import { deleteSession } from '@/lib/auth/session'

/**
 * POST /api/auth/logout
 * Logout user and invalidate current session
 */
export const POST = withAuth(async (request: NextRequest, authData) => {
  try {
    // Extract session token from authorization header
    const authHeader = request.headers.get('authorization')
    const sessionToken = authHeader?.replace(/^Bearer\s+/, '') || ''

    if (!sessionToken) {
      return createErrorResponse('No session token provided', 400, 'MISSING_SESSION_TOKEN')
    }

    // Delete the session from database
    await deleteSession(sessionToken)

    return createSuccessResponse({
      success: true,
      message: 'Logged out successfully'
    })

  } catch (error) {
    console.error('Logout error:', error)
    return createErrorResponse('Failed to logout', 500, 'LOGOUT_ERROR')
  }
})

/**
 * OPTIONS /api/auth/logout
 */
export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': process.env.NEXTAUTH_URL || 'http://localhost:3000',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  })
}