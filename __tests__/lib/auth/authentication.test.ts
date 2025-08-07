import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals'
import { db } from '../../../src/lib/db'
import { users, sessions } from '../../../src/lib/db/schema'
import { eq } from 'drizzle-orm'
import { encryptApiKey, decryptApiKey, validateAnthropicApiKey } from '../../../src/lib/auth/encryption'
import { createAuthSession, validateSession, deleteSession } from '../../../src/lib/auth/session'

describe('Authentication System', () => {
  let testUser: any = null

  beforeEach(async () => {
    // Clean up any existing test data
    await db.delete(users).where(eq(users.email, 'auth-test@example.com'))
  })

  afterAll(async () => {
    // Clean up test data
    if (testUser) {
      await db.delete(users).where(eq(users.id, testUser.id))
    }
  })

  describe('API Key Encryption', () => {
    test('should encrypt and decrypt API keys correctly', async () => {
      const originalApiKey = 'sk-ant-test-key-1234567890abcdef'
      
      // Encrypt the API key
      const encryptedKey = await encryptApiKey(originalApiKey)
      expect(encryptedKey).toBeDefined()
      expect(encryptedKey).not.toBe(originalApiKey)
      expect(encryptedKey.length).toBeGreaterThan(originalApiKey.length)

      // Decrypt the API key
      const decryptedKey = await decryptApiKey(encryptedKey)
      expect(decryptedKey).toBe(originalApiKey)
    })

    test('should handle empty API keys gracefully', async () => {
      await expect(encryptApiKey('')).rejects.toThrow('API key cannot be empty')
      await expect(decryptApiKey('')).rejects.toThrow('Encrypted data cannot be empty')
    })

    test('should validate Anthropic API key format', async () => {
      const validKey = 'sk-ant-api03-test-key-1234567890abcdef'
      const invalidKey = 'invalid-key-format'
      
      expect(await validateAnthropicApiKey(validKey)).toBe(true)
      expect(await validateAnthropicApiKey(invalidKey)).toBe(false)
    })
  })

  describe('User Management', () => {
    test('should create user with encrypted API key', async () => {
      const userData = {
        email: 'auth-test@example.com',
        name: 'Test User',
        anthropicApiKey: 'sk-ant-api03-test-key-1234567890abcdef'
      }

      // Encrypt API key before storing
      const encryptedKey = await encryptApiKey(userData.anthropicApiKey)

      // Create user in database
      const [createdUser] = await db.insert(users).values({
        email: userData.email,
        name: userData.name,
        anthropicApiKey: encryptedKey
      }).returning()

      expect(createdUser).toBeDefined()
      expect(createdUser.email).toBe(userData.email)
      expect(createdUser.anthropicApiKey).toBe(encryptedKey)
      expect(createdUser.anthropicApiKey).not.toBe(userData.anthropicApiKey)

      testUser = createdUser
    })

    test('should retrieve and decrypt user API key', async () => {
      // First create a user (reuse from previous test)
      const originalApiKey = 'sk-ant-api03-test-key-1234567890abcdef'
      const encryptedKey = await encryptApiKey(originalApiKey)

      const [createdUser] = await db.insert(users).values({
        email: 'decrypt-test@example.com',
        name: 'Decrypt Test',
        anthropicApiKey: encryptedKey
      }).returning()

      // Retrieve user and decrypt API key
      const [retrievedUser] = await db.select().from(users).where(eq(users.id, createdUser.id))
      expect(retrievedUser).toBeDefined()

      const decryptedKey = await decryptApiKey(retrievedUser.anthropicApiKey!)
      expect(decryptedKey).toBe(originalApiKey)

      // Cleanup
      await db.delete(users).where(eq(users.id, createdUser.id))
    })

    test('should enforce unique email constraint', async () => {
      const userData = {
        email: 'unique-auth-test@example.com',
        name: 'Unique Test',
        anthropicApiKey: await encryptApiKey('sk-ant-api03-test-unique')
      }

      // Create first user
      await db.insert(users).values(userData)

      // Attempt to create duplicate should fail
      await expect(
        db.insert(users).values(userData)
      ).rejects.toThrow()

      // Cleanup
      await db.delete(users).where(eq(users.email, userData.email))
    })
  })

  describe('Session Management', () => {
    let sessionTestUser: any

    beforeAll(async () => {
      // Create test user for session tests
      const encryptedKey = await encryptApiKey('sk-ant-api03-session-test')
      const [user] = await db.insert(users).values({
        email: 'session-test@example.com',
        name: 'Session Test',
        anthropicApiKey: encryptedKey
      }).returning()
      sessionTestUser = user
    })

    afterAll(async () => {
      // Cleanup session test user
      if (sessionTestUser) {
        await db.delete(users).where(eq(users.id, sessionTestUser.id))
      }
    })

    test('should create authentication session', async () => {
      const sessionData = await createAuthSession(sessionTestUser.id)
      
      expect(sessionData).toBeDefined()
      expect(sessionData.sessionToken).toBeDefined()
      expect(sessionData.expires).toBeDefined()
      expect(sessionData.userId).toBe(sessionTestUser.id)

      // Verify session exists in database
      const [dbSession] = await db.select().from(sessions)
        .where(eq(sessions.sessionToken, sessionData.sessionToken))
      
      expect(dbSession).toBeDefined()
      expect(dbSession.userId).toBe(sessionTestUser.id)
    })

    test('should validate active session', async () => {
      // Create session
      const sessionData = await createAuthSession(sessionTestUser.id)
      
      // Validate session
      const validatedSession = await validateSession(sessionData.sessionToken)
      expect(validatedSession).toBeDefined()
      expect(validatedSession.userId).toBe(sessionTestUser.id)
      expect(validatedSession.isValid).toBe(true)
    })

    test('should reject expired session', async () => {
      // Create session with past expiration date
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000) // Yesterday
      const [expiredSession] = await db.insert(sessions).values({
        userId: sessionTestUser.id,
        sessionToken: 'expired-session-token',
        expires: pastDate
      }).returning()

      // Validate expired session
      const validatedSession = await validateSession(expiredSession.sessionToken)
      expect(validatedSession.isValid).toBe(false)
    })

    test('should delete session on logout', async () => {
      // Create session
      const sessionData = await createAuthSession(sessionTestUser.id)
      
      // Verify session exists
      let [dbSession] = await db.select().from(sessions)
        .where(eq(sessions.sessionToken, sessionData.sessionToken))
      expect(dbSession).toBeDefined()

      // Delete session
      await deleteSession(sessionData.sessionToken)

      // Verify session is deleted
      const deletedSession = await db.select().from(sessions)
        .where(eq(sessions.sessionToken, sessionData.sessionToken))
      expect(deletedSession.length).toBe(0)
    })
  })

  describe('Authentication Flow', () => {
    test('should handle complete authentication flow', async () => {
      const userEmail = 'flow-test@example.com'
      const apiKey = 'sk-ant-api03-flow-test-key'

      // Step 1: Validate API key format
      expect(await validateAnthropicApiKey(apiKey)).toBe(true)

      // Step 2: Encrypt and store user
      const encryptedKey = await encryptApiKey(apiKey)
      const [newUser] = await db.insert(users).values({
        email: userEmail,
        name: 'Flow Test',
        anthropicApiKey: encryptedKey
      }).returning()

      // Step 3: Create session
      const sessionData = await createAuthSession(newUser.id)
      expect(sessionData.sessionToken).toBeDefined()

      // Step 4: Validate session
      const validatedSession = await validateSession(sessionData.sessionToken)
      expect(validatedSession.isValid).toBe(true)

      // Step 5: Retrieve and decrypt user data
      const [retrievedUser] = await db.select().from(users).where(eq(users.id, newUser.id))
      const decryptedKey = await decryptApiKey(retrievedUser.anthropicApiKey!)
      expect(decryptedKey).toBe(apiKey)

      // Step 6: Logout - delete session
      await deleteSession(sessionData.sessionToken)
      const loggedOutSession = await validateSession(sessionData.sessionToken)
      expect(loggedOutSession.isValid).toBe(false)

      // Cleanup
      await db.delete(users).where(eq(users.id, newUser.id))
    })
  })
})