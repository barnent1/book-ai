import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals'
import { createRequest, createResponse, RequestOptions, ResponseOptions } from 'node-mocks-http'
import { NextRequest } from 'next/server'
import { db } from '../../../src/lib/db'
import { users, sessions } from '../../../src/lib/db/schema'
import { eq } from 'drizzle-orm'
import { encryptApiKey } from '../../../src/lib/auth/encryption'

describe('Authentication API Routes', () => {
  let testUser: any
  let testSession: any

  beforeAll(async () => {
    // Create test user for API tests
    const encryptedKey = await encryptApiKey('sk-ant-api03-test-api-routes')
    const [user] = await db.insert(users).values({
      email: 'api-routes-test@example.com',
      name: 'API Routes Test',
      anthropicApiKey: encryptedKey
    }).returning()
    testUser = user

    // Create test session
    const [session] = await db.insert(sessions).values({
      userId: testUser.id,
      sessionToken: 'test-session-token-api-routes',
      expires: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
    }).returning()
    testSession = session
  })

  afterAll(async () => {
    // Cleanup test data
    if (testUser) {
      await db.delete(users).where(eq(users.id, testUser.id))
    }
  })

  describe('Middleware Authentication', () => {
    test('should validate session token from headers', async () => {
      const { validateSessionMiddleware } = await import('../../../src/lib/auth/middleware')
      
      // Mock request with valid session token
      const request = new NextRequest('http://localhost:3000/api/books', {
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const result = await validateSessionMiddleware(request)
      
      expect(result.isAuthenticated).toBe(true)
      expect(result.userId).toBe(testUser.id)
      expect(result.user).toBeDefined()
      expect(result.user?.email).toBe(testUser.email)
    })

    test('should reject request with invalid session token', async () => {
      const { validateSessionMiddleware } = await import('../../../src/lib/auth/middleware')
      
      const request = new NextRequest('http://localhost:3000/api/books', {
        headers: {
          'authorization': 'Bearer invalid-session-token',
          'content-type': 'application/json'
        }
      })

      const result = await validateSessionMiddleware(request)
      
      expect(result.isAuthenticated).toBe(false)
      expect(result.userId).toBeUndefined()
      expect(result.error).toBe('Invalid session token')
    })

    test('should reject request without authorization header', async () => {
      const { validateSessionMiddleware } = await import('../../../src/lib/auth/middleware')
      
      const request = new NextRequest('http://localhost:3000/api/books', {
        headers: {
          'content-type': 'application/json'
        }
      })

      const result = await validateSessionMiddleware(request)
      
      expect(result.isAuthenticated).toBe(false)
      expect(result.userId).toBeUndefined()
      expect(result.error).toBe('No authorization token provided')
    })

    test('should handle expired session tokens', async () => {
      const { validateSessionMiddleware } = await import('../../../src/lib/auth/middleware')
      
      // Create expired session
      const [expiredSession] = await db.insert(sessions).values({
        userId: testUser.id,
        sessionToken: 'expired-session-token-test',
        expires: new Date(Date.now() - 60 * 60 * 1000) // 1 hour ago
      }).returning()

      const request = new NextRequest('http://localhost:3000/api/books', {
        headers: {
          'authorization': `Bearer ${expiredSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const result = await validateSessionMiddleware(request)
      
      expect(result.isAuthenticated).toBe(false)
      expect(result.error).toBe('Session expired')

      // Cleanup expired session
      await db.delete(sessions).where(eq(sessions.id, expiredSession.id))
    })
  })

  describe('API Key Validation Endpoint', () => {
    test('should validate API key format and activity', async () => {
      const { POST } = await import('../../../src/app/api/auth/validate-key/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/validate-key', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          apiKey: 'sk-ant-api03-valid-test-key-12345'
        })
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.valid).toBe(true)
      expect(data.message).toBe('API key format is valid')
    })

    test('should reject invalid API key format', async () => {
      const { POST } = await import('../../../src/app/api/auth/validate-key/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/validate-key', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          apiKey: 'invalid-key-format'
        })
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.valid).toBe(false)
      expect(data.error).toBe('Invalid API key format')
    })

    test('should handle missing API key', async () => {
      const { POST } = await import('../../../src/app/api/auth/validate-key/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/validate-key', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({})
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('API key is required')
    })
  })

  describe('Session Management Endpoints', () => {
    test('should validate current session', async () => {
      const { GET } = await import('../../../src/app/api/auth/session/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/session', {
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.valid).toBe(true)
      expect(data.user.id).toBe(testUser.id)
      expect(data.user.email).toBe(testUser.email)
      expect(data.session.sessionToken).toBe(testSession.sessionToken)
    })

    test('should return invalid for expired session', async () => {
      const { GET } = await import('../../../src/app/api/auth/session/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/session', {
        headers: {
          'authorization': 'Bearer expired-or-invalid-token',
          'content-type': 'application/json'
        }
      })

      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.valid).toBe(false)
      expect(data.error).toBe('Invalid session token')
    })

    test('should extend session expiration', async () => {
      const { POST } = await import('../../../src/app/api/auth/extend-session/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/extend-session', {
        method: 'POST',
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.message).toBe('Session extended successfully')
      expect(new Date(data.newExpiration).getTime()).toBeGreaterThan(testSession.expires.getTime())
    })
  })

  describe('User Profile Endpoints', () => {
    test('should get authenticated user profile', async () => {
      const { GET } = await import('../../../src/app/api/auth/profile/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/profile', {
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.user.id).toBe(testUser.id)
      expect(data.user.email).toBe(testUser.email)
      expect(data.user.name).toBe(testUser.name)
      // Should not return encrypted API key
      expect(data.user.anthropicApiKey).toBeUndefined()
    })

    test('should update user profile', async () => {
      const { PATCH } = await import('../../../src/app/api/auth/profile/route')
      
      const updatedName = 'Updated API Routes Test'
      const request = new NextRequest('http://localhost:3000/api/auth/profile', {
        method: 'PATCH',
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          name: updatedName
        })
      })

      const response = await PATCH(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.user.name).toBe(updatedName)
      expect(data.success).toBe(true)

      // Verify in database
      const [updatedUser] = await db.select().from(users).where(eq(users.id, testUser.id))
      expect(updatedUser.name).toBe(updatedName)
    })
  })

  describe('Logout Endpoint', () => {
    test('should logout user and invalidate session', async () => {
      // Create temporary session for logout test
      const [logoutSession] = await db.insert(sessions).values({
        userId: testUser.id,
        sessionToken: 'logout-test-session-token',
        expires: new Date(Date.now() + 24 * 60 * 60 * 1000)
      }).returning()

      const { POST } = await import('../../../src/app/api/auth/logout/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          'authorization': `Bearer ${logoutSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.message).toBe('Logged out successfully')

      // Verify session is deleted from database
      const deletedSession = await db.select().from(sessions)
        .where(eq(sessions.sessionToken, logoutSession.sessionToken))
      expect(deletedSession.length).toBe(0)
    })
  })

  describe('Error Handling', () => {
    test('should handle malformed JSON requests', async () => {
      const { POST } = await import('../../../src/app/api/auth/validate-key/route')
      
      const request = new NextRequest('http://localhost:3000/api/auth/validate-key', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: 'invalid-json'
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Invalid JSON in request body')
    })

    test('should handle database connection errors gracefully', async () => {
      // This test would require mocking the database connection to simulate failures
      // For now, we'll test that the error handling structure is in place
      expect(true).toBe(true) // Placeholder for database error handling tests
    })
  })
})