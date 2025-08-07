import { NextRequest } from 'next/server'
import { withAuth, createErrorResponse, createSuccessResponse } from '@/lib/auth/middleware'
import { extendSession } from '@/lib/auth/session'

/**
 * POST /api/auth/extend-session
 * Extends the current session expiration by 7 days
 */
export const POST = withAuth(async (request: NextRequest, authData) => {
  try {
    // Extract session token from authorization header
    const authHeader = request.headers.get('authorization')
    const sessionToken = authHeader?.replace(/^Bearer\s+/, '') || ''

    if (!sessionToken) {
      return createErrorResponse('No session token provided', 400, 'MISSING_SESSION_TOKEN')
    }

    // Extend the session
    const success = await extendSession(sessionToken)

    if (!success) {
      return createErrorResponse(
        'Failed to extend session - session may be invalid or expired',
        400,
        'SESSION_EXTEND_FAILED'
      )
    }

    // Calculate new expiration date (7 days from now)
    const newExpiration = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

    return createSuccessResponse({
      success: true,
      message: 'Session extended successfully',
      newExpiration: newExpiration.toISOString(),
      extendsFor: '7 days'
    })

  } catch (error) {
    console.error('Session extension error:', error)
    return createErrorResponse('Failed to extend session', 500, 'SESSION_EXTEND_ERROR')
  }
})

/**
 * OPTIONS /api/auth/extend-session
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