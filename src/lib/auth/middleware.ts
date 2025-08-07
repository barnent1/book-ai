import { NextRequest } from 'next/server'
import { db } from '../db'
import { sessions, users } from '../db/schema'
import { eq, and, gt } from 'drizzle-orm'

export interface AuthMiddlewareResult {
  isAuthenticated: boolean
  userId?: string
  user?: {
    id: string
    email: string
    name?: string
  }
  error?: string
}

/**
 * Validates session token from Authorization header
 */
export async function validateSessionMiddleware(request: NextRequest): Promise<AuthMiddlewareResult> {
  try {
    // Extract authorization header
    const authHeader = request.headers.get('authorization')
    
    if (!authHeader) {
      return {
        isAuthenticated: false,
        error: 'No authorization token provided'
      }
    }

    // Extract token from Bearer format
    const token = authHeader.replace(/^Bearer\s+/, '')
    
    if (!token || token === authHeader) {
      return {
        isAuthenticated: false,
        error: 'Invalid authorization header format'
      }
    }

    // Validate session token in database
    const [sessionData] = await db
      .select({
        sessionId: sessions.id,
        sessionToken: sessions.sessionToken,
        expires: sessions.expires,
        userId: sessions.userId,
        userEmail: users.email,
        userName: users.name
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(
        and(
          eq(sessions.sessionToken, token),
          gt(sessions.expires, new Date()) // Only valid (non-expired) sessions
        )
      )

    if (!sessionData) {
      // Check if there's an expired session with this token
      const [expiredSession] = await db
        .select({ expires: sessions.expires })
        .from(sessions)
        .where(eq(sessions.sessionToken, token))
      
      if (expiredSession && expiredSession.expires <= new Date()) {
        return {
          isAuthenticated: false,
          error: 'Session expired'
        }
      }
      
      return {
        isAuthenticated: false,
        error: 'Invalid session token'
      }
    }

    // Check if session is expired (double-check)
    if (sessionData.expires <= new Date()) {
      return {
        isAuthenticated: false,
        error: 'Session expired'
      }
    }

    return {
      isAuthenticated: true,
      userId: sessionData.userId!,
      user: {
        id: sessionData.userId!,
        email: sessionData.userEmail,
        name: sessionData.userName || undefined
      }
    }
  } catch (error) {
    console.error('Session validation error:', error)
    return {
      isAuthenticated: false,
      error: 'Authentication service error'
    }
  }
}

/**
 * Higher-order function to protect API routes
 */
export function withAuth(handler: (request: NextRequest, authData: AuthMiddlewareResult) => Promise<Response>) {
  return async function(request: NextRequest): Promise<Response> {
    const authResult = await validateSessionMiddleware(request)
    
    if (!authResult.isAuthenticated) {
      return new Response(
        JSON.stringify({
          error: authResult.error || 'Authentication required',
          code: 'UNAUTHORIZED'
        }),
        {
          status: 401,
          headers: { 'Content-Type': 'application/json' }
        }
      )
    }

    // Call the protected handler with auth data
    return handler(request, authResult)
  }
}

/**
 * Middleware to validate API requests and add rate limiting headers
 */
export function addSecurityHeaders(response: Response): Response {
  // Add security headers
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-XSS-Protection', '1; mode=block')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  
  // Add CORS headers for API routes
  response.headers.set('Access-Control-Allow-Origin', process.env.NEXTAUTH_URL || 'http://localhost:3000')
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS')
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  response.headers.set('Access-Control-Max-Age', '86400')

  return response
}

/**
 * Validates request body JSON and handles parsing errors
 */
export async function parseRequestBody(request: NextRequest): Promise<{ data?: any; error?: string }> {
  try {
    if (request.method === 'GET' || request.method === 'DELETE') {
      return { data: null }
    }

    const body = await request.text()
    
    if (!body.trim()) {
      return { data: null }
    }

    const parsedBody = JSON.parse(body)
    return { data: parsedBody }
  } catch (error) {
    return { error: 'Invalid JSON in request body' }
  }
}

/**
 * Creates standardized API error responses
 */
export function createErrorResponse(
  message: string, 
  statusCode: number = 400, 
  code?: string
): Response {
  return new Response(
    JSON.stringify({
      error: message,
      code: code || 'API_ERROR',
      timestamp: new Date().toISOString()
    }),
    {
      status: statusCode,
      headers: { 'Content-Type': 'application/json' }
    }
  )
}

/**
 * Creates standardized API success responses
 */
export function createSuccessResponse(data: any, statusCode: number = 200): Response {
  const response = new Response(
    JSON.stringify({
      ...data,
      timestamp: new Date().toISOString()
    }),
    {
      status: statusCode,
      headers: { 'Content-Type': 'application/json' }
    }
  )
  
  return addSecurityHeaders(response)
}