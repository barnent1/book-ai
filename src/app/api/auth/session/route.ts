import { NextRequest } from 'next/server'
import { validateSessionMiddleware, createErrorResponse, createSuccessResponse } from '@/lib/auth/middleware'
import { db } from '@/lib/db'
import { sessions } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

/**
 * GET /api/auth/session
 * Validates current session and returns user information
 */
export async function GET(request: NextRequest) {
  try {
    // Validate session using middleware
    const authResult = await validateSessionMiddleware(request)
    
    if (!authResult.isAuthenticated) {
      return createSuccessResponse({
        valid: false,
        error: authResult.error || 'Invalid or expired session'
      }, 401)
    }

    // Get session details
    const authHeader = request.headers.get('authorization')
    const sessionToken = authHeader?.replace(/^Bearer\s+/, '') || ''

    const [sessionDetails] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.sessionToken, sessionToken))

    if (!sessionDetails) {
      return createErrorResponse('Session not found', 401, 'SESSION_NOT_FOUND')
    }

    return createSuccessResponse({
      valid: true,
      user: authResult.user,
      session: {
        sessionToken: sessionDetails.sessionToken,
        expires: sessionDetails.expires.toISOString(),
        createdAt: sessionDetails.createdAt?.toISOString()
      }
    })

  } catch (error) {
    console.error('Session validation error:', error)
    return createErrorResponse('Failed to validate session', 500, 'SESSION_ERROR')
  }
}

/**
 * OPTIONS /api/auth/session
 */
export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': process.env.NEXTAUTH_URL || 'http://localhost:3000',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  })
}