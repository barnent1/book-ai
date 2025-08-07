import { randomBytes } from 'crypto'
import { db } from '../db'
import { sessions, users } from '../db/schema'
import { eq, and, gt, lt } from 'drizzle-orm'

export interface SessionData {
  sessionToken: string
  expires: Date
  userId: string
}

export interface ValidatedSession {
  isValid: boolean
  userId?: string
  sessionToken?: string
  expires?: Date
}

/**
 * Creates a new authentication session for a user
 */
export async function createAuthSession(userId: string): Promise<SessionData> {
  if (!userId) {
    throw new Error('User ID is required')
  }

  // Generate secure random session token
  const sessionToken = randomBytes(32).toString('hex')
  
  // Set expiration to 7 days from now
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

  try {
    // Insert session into database
    const [session] = await db.insert(sessions).values({
      userId,
      sessionToken,
      expires
    }).returning()

    // Update user's last login time
    await db.update(users)
      .set({ lastLogin: new Date() })
      .where(eq(users.id, userId))

    return {
      sessionToken: session.sessionToken,
      expires: session.expires,
      userId: session.userId!
    }
  } catch (error) {
    throw new Error(`Failed to create session: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Validates a session token and returns session info if valid
 */
export async function validateSession(sessionToken: string): Promise<ValidatedSession> {
  if (!sessionToken) {
    return { isValid: false }
  }

  try {
    // Query session from database with expiration check
    const [session] = await db.select()
      .from(sessions)
      .where(
        and(
          eq(sessions.sessionToken, sessionToken),
          gt(sessions.expires, new Date()) // Only get non-expired sessions
        )
      )

    if (!session) {
      return { isValid: false }
    }

    return {
      isValid: true,
      userId: session.userId!,
      sessionToken: session.sessionToken,
      expires: session.expires
    }
  } catch (error) {
    console.error('Session validation error:', error)
    return { isValid: false }
  }
}

/**
 * Deletes a session (logout)
 */
export async function deleteSession(sessionToken: string): Promise<void> {
  if (!sessionToken) {
    throw new Error('Session token is required')
  }

  try {
    await db.delete(sessions).where(eq(sessions.sessionToken, sessionToken))
  } catch (error) {
    throw new Error(`Failed to delete session: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Deletes all sessions for a user (logout from all devices)
 */
export async function deleteAllUserSessions(userId: string): Promise<void> {
  if (!userId) {
    throw new Error('User ID is required')
  }

  try {
    await db.delete(sessions).where(eq(sessions.userId, userId))
  } catch (error) {
    throw new Error(`Failed to delete user sessions: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Cleans up expired sessions (maintenance function)
 */
export async function cleanupExpiredSessions(): Promise<number> {
  try {
    const deletedSessions = await db.delete(sessions)
      .where(and(
        // Delete sessions that expired more than 1 hour ago
        lt(sessions.expires, new Date(Date.now() - 60 * 60 * 1000))
      ))
      .returning({ id: sessions.id })

    return deletedSessions.length
  } catch (error) {
    console.error('Session cleanup error:', error)
    return 0
  }
}

/**
 * Extends a session expiration by 7 days
 */
export async function extendSession(sessionToken: string): Promise<boolean> {
  if (!sessionToken) {
    return false
  }

  try {
    const newExpiration = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    
    const result = await db.update(sessions)
      .set({ expires: newExpiration })
      .where(
        and(
          eq(sessions.sessionToken, sessionToken),
          gt(sessions.expires, new Date()) // Only extend valid sessions
        )
      )
      .returning({ id: sessions.id })

    return result.length > 0
  } catch (error) {
    console.error('Session extension error:', error)
    return false
  }
}