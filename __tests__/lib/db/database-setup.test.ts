import { describe, test, expect, beforeAll, afterAll } from '@jest/globals'
import { Pool } from 'pg'
import { db, testConnection } from '../../../src/lib/db'
import { users, books, researchItems, outlines, chapters } from '../../../src/lib/db/schema'
import { eq } from 'drizzle-orm'

describe('Database Setup', () => {
  beforeAll(async () => {
    // Ensure database connection is working
    const isConnected = await testConnection()
    if (!isConnected) {
      throw new Error('Database connection failed')
    }
  })

  test('should connect to PostgreSQL database', async () => {
    const result = await testConnection()
    expect(result).toBe(true)
  })

  test('should have all required extensions installed', async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL })
    const client = await pool.connect()
    
    try {
      // Check uuid-ossp extension
      const uuidResult = await client.query(`
        SELECT EXISTS (
          SELECT 1 FROM pg_extension WHERE extname = 'uuid-ossp'
        ) as exists
      `)
      expect(uuidResult.rows[0].exists).toBe(true)

      // Check pgcrypto extension
      const cryptoResult = await client.query(`
        SELECT EXISTS (
          SELECT 1 FROM pg_extension WHERE extname = 'pgcrypto'
        ) as exists
      `)
      expect(cryptoResult.rows[0].exists).toBe(true)
    } finally {
      client.release()
      await pool.end()
    }
  })

  test('should have all required tables created', async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL })
    const client = await pool.connect()
    
    try {
      const tableNames = [
        'users', 'sessions', 'books', 'book_settings', 'research_items',
        'outlines', 'outline_items', 'chapters', 'chapter_versions',
        'conversations', 'messages', 'context_snapshots', 'app_settings', 'user_activities'
      ]

      for (const tableName of tableNames) {
        const result = await client.query(`
          SELECT EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_name = $1
          ) as exists
        `, [tableName])
        
        expect(result.rows[0].exists).toBe(true)
      }
    } finally {
      client.release()
      await pool.end()
    }
  })

  test('should create and query users table', async () => {
    // Insert test user with unique email
    const testUser = {
      email: `test-${Date.now()}@example.com`,
      name: 'Test User',
      anthropicApiKey: 'test-key-encrypted'
    }

    const [insertedUser] = await db.insert(users).values(testUser).returning()
    expect(insertedUser).toBeDefined()
    expect(insertedUser.email).toBe(testUser.email)
    expect(insertedUser.id).toBeDefined()

    // Query user
    const [queriedUser] = await db.select().from(users).where(eq(users.id, insertedUser.id))
    expect(queriedUser).toBeDefined()
    expect(queriedUser.email).toBe(testUser.email)

    // Cleanup
    await db.delete(users).where(eq(users.id, insertedUser.id))
  })

  test('should handle foreign key relationships', async () => {
    // Create user with unique email
    const [testUser] = await db.insert(users).values({
      email: `relationship-test-${Date.now()}@example.com`,
      name: 'Relationship Test'
    }).returning()

    // Create book for user
    const [testBook] = await db.insert(books).values({
      userId: testUser.id,
      title: 'Test Book',
      description: 'A test book for foreign key testing'
    }).returning()

    expect(testBook.userId).toBe(testUser.id)

    // Create research item for book
    const [testResearch] = await db.insert(researchItems).values({
      bookId: testBook.id,
      title: 'Test Research',
      content: 'This is test research content in markdown format.'
    }).returning()

    expect(testResearch.bookId).toBe(testBook.id)

    // Cleanup (cascading deletes should handle related records)
    await db.delete(users).where(eq(users.id, testUser.id))

    // Verify cascade delete worked
    const deletedBook = await db.select().from(books).where(eq(books.id, testBook.id))
    expect(deletedBook.length).toBe(0)

    const deletedResearch = await db.select().from(researchItems).where(eq(researchItems.id, testResearch.id))
    expect(deletedResearch.length).toBe(0)
  })

  test('should support JSONB operations', async () => {
    // Create user and book with unique email
    const uniqueEmail = `jsonb-test-${Date.now()}@example.com`
    const [testUser] = await db.insert(users).values({
      email: uniqueEmail,
      name: 'JSONB Test'
    }).returning()

    const [testBook] = await db.insert(books).values({
      userId: testUser.id,
      title: 'JSONB Test Book'
    }).returning()

    // Create research item with JSONB tags
    const tags = ['AI', 'machine learning', 'research']
    const [research] = await db.insert(researchItems).values({
      bookId: testBook.id,
      title: 'JSONB Test Research',
      content: 'Testing JSONB functionality',
      tags: tags
    }).returning()

    expect(research.tags).toEqual(tags)

    // Cleanup
    await db.delete(users).where(eq(users.id, testUser.id))
  })

  test('should enforce data constraints', async () => {
    // Test unique email constraint
    const uniqueEmail = `unique-test-${Date.now()}@example.com`
    const testUser = {
      email: uniqueEmail,
      name: 'Unique Test'
    }

    await db.insert(users).values(testUser)

    // Should fail on duplicate email
    await expect(
      db.insert(users).values(testUser)
    ).rejects.toThrow()

    // Cleanup
    await db.delete(users).where(eq(users.email, uniqueEmail))
  })
})