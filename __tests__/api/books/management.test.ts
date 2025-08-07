import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals'
import { NextRequest } from 'next/server'
import { db } from '../../../src/lib/db'
import { users, sessions, books, bookSettings } from '../../../src/lib/db/schema'
import { eq, and } from 'drizzle-orm'
import { encryptApiKey } from '../../../src/lib/auth/encryption'

describe('Book Management API', () => {
  let testUser: any
  let testSession: any
  let testBook: any

  beforeAll(async () => {
    // Create test user
    const encryptedKey = await encryptApiKey('sk-ant-api03-test-book-management')
    const [user] = await db.insert(users).values({
      email: 'book-management-test@example.com',
      name: 'Book Management Test',
      anthropicApiKey: encryptedKey
    }).returning()
    testUser = user

    // Create test session
    const [session] = await db.insert(sessions).values({
      userId: testUser.id,
      sessionToken: 'test-session-book-management',
      expires: new Date(Date.now() + 24 * 60 * 60 * 1000)
    }).returning()
    testSession = session
  })

  afterAll(async () => {
    // Cleanup test data
    if (testUser) {
      await db.delete(users).where(eq(users.id, testUser.id))
    }
  })

  beforeEach(async () => {
    // Clean up any test books before each test
    await db.delete(books).where(eq(books.userId, testUser.id))
  })

  describe('GET /api/books', () => {
    test('should retrieve all books for authenticated user', async () => {
      // Create test books
      const [book1] = await db.insert(books).values({
        userId: testUser.id,
        title: 'Test Book 1',
        description: 'First test book',
        status: 'draft',
        currentWordCount: 1000,
        targetWordCount: 50000
      }).returning()

      const [book2] = await db.insert(books).values({
        userId: testUser.id,
        title: 'Test Book 2',
        description: 'Second test book',
        status: 'outline',
        currentWordCount: 0,
        targetWordCount: 30000
      }).returning()

      const { GET } = await import('../../../src/app/api/books/route')
      
      const request = new NextRequest('http://localhost:3000/api/books', {
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.books).toHaveLength(2)
      expect(data.total).toBe(2)
      
      const bookTitles = data.books.map((b: any) => b.title).sort()
      expect(bookTitles).toEqual(['Test Book 1', 'Test Book 2'])
      
      // Check book structure
      const firstBook = data.books[0]
      expect(firstBook).toHaveProperty('id')
      expect(firstBook).toHaveProperty('title')
      expect(firstBook).toHaveProperty('status')
      expect(firstBook).toHaveProperty('currentWordCount')
      expect(firstBook).toHaveProperty('createdAt')
      expect(firstBook).toHaveProperty('updatedAt')
    })

    test('should filter books by status', async () => {
      // Create books with different statuses
      await db.insert(books).values([
        { userId: testUser.id, title: 'Draft Book', status: 'draft' },
        { userId: testUser.id, title: 'Outline Book', status: 'outline' },
        { userId: testUser.id, title: 'Writing Book', status: 'writing' }
      ])

      const { GET } = await import('../../../src/app/api/books/route')
      
      const request = new NextRequest('http://localhost:3000/api/books?status=draft', {
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.books).toHaveLength(1)
      expect(data.books[0].title).toBe('Draft Book')
      expect(data.books[0].status).toBe('draft')
    })

    test('should support pagination', async () => {
      // Create multiple books for pagination test
      const bookPromises = []
      for (let i = 1; i <= 10; i++) {
        bookPromises.push(
          db.insert(books).values({
            userId: testUser.id,
            title: `Book ${i}`,
            status: 'draft'
          })
        )
      }
      await Promise.all(bookPromises)

      const { GET } = await import('../../../src/app/api/books/route')
      
      const request = new NextRequest('http://localhost:3000/api/books?limit=5&offset=0', {
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.books).toHaveLength(5)
      expect(data.total).toBe(10)
    })

    test('should return empty array for user with no books', async () => {
      const { GET } = await import('../../../src/app/api/books/route')
      
      const request = new NextRequest('http://localhost:3000/api/books', {
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.books).toHaveLength(0)
      expect(data.total).toBe(0)
    })

    test('should reject unauthenticated requests', async () => {
      const { GET } = await import('../../../src/app/api/books/route')
      
      const request = new NextRequest('http://localhost:3000/api/books')

      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.error).toContain('Authentication')
    })
  })

  describe('POST /api/books', () => {
    test('should create a new book with all fields', async () => {
      const { POST } = await import('../../../src/app/api/books/route')
      
      const bookData = {
        title: 'New Test Book',
        description: 'A comprehensive test book',
        genre: 'Non-fiction',
        targetWordCount: 75000,
        writingStyle: 'Professional and informative',
        targetAudience: 'Software developers',
        tone: 'Friendly but authoritative'
      }

      const request = new NextRequest('http://localhost:3000/api/books', {
        method: 'POST',
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify(bookData)
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(201)
      expect(data.success).toBe(true)
      expect(data.book.title).toBe(bookData.title)
      expect(data.book.description).toBe(bookData.description)
      expect(data.book.genre).toBe(bookData.genre)
      expect(data.book.targetWordCount).toBe(bookData.targetWordCount)
      expect(data.book.status).toBe('draft')
      expect(data.book.currentWordCount).toBe(0)

      // Verify book exists in database
      const [dbBook] = await db.select().from(books).where(eq(books.id, data.book.id))
      expect(dbBook).toBeDefined()
      expect(dbBook.userId).toBe(testUser.id)

      // Verify book settings were created
      const [dbSettings] = await db.select().from(bookSettings).where(eq(bookSettings.bookId, data.book.id))
      expect(dbSettings).toBeDefined()
      expect(dbSettings.writingStyle).toBe(bookData.writingStyle)
      expect(dbSettings.targetAudience).toBe(bookData.targetAudience)
      expect(dbSettings.tone).toBe(bookData.tone)
    })

    test('should create book with minimal required fields', async () => {
      const { POST } = await import('../../../src/app/api/books/route')
      
      const bookData = {
        title: 'Minimal Book'
      }

      const request = new NextRequest('http://localhost:3000/api/books', {
        method: 'POST',
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify(bookData)
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(201)
      expect(data.book.title).toBe('Minimal Book')
      expect(data.book.status).toBe('draft')
      expect(data.book.currentWordCount).toBe(0)
      expect(data.book.description).toBeNull()
      expect(data.book.genre).toBeNull()
    })

    test('should validate required title field', async () => {
      const { POST } = await import('../../../src/app/api/books/route')
      
      const request = new NextRequest('http://localhost:3000/api/books', {
        method: 'POST',
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify({})
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toContain('Validation')
    })

    test('should validate field lengths and types', async () => {
      const { POST } = await import('../../../src/app/api/books/route')
      
      const bookData = {
        title: 'x'.repeat(501), // Too long
        targetWordCount: -100 // Invalid
      }

      const request = new NextRequest('http://localhost:3000/api/books', {
        method: 'POST',
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify(bookData)
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toContain('Validation')
    })
  })

  describe('GET /api/books/[bookId]', () => {
    beforeEach(async () => {
      // Create test book for single book tests
      const [book] = await db.insert(books).values({
        userId: testUser.id,
        title: 'Single Book Test',
        description: 'Test book for individual operations',
        genre: 'Technical',
        status: 'outline',
        currentWordCount: 2500,
        targetWordCount: 40000
      }).returning()
      testBook = book

      // Create book settings
      await db.insert(bookSettings).values({
        bookId: testBook.id,
        writingStyle: 'Technical and detailed',
        targetAudience: 'Developers',
        tone: 'Professional'
      })
    })

    test('should get detailed book information', async () => {
      const { GET } = await import('../../../src/app/api/books/[bookId]/route')
      
      const request = new NextRequest(`http://localhost:3000/api/books/${testBook.id}`, {
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await GET(request, { params: { bookId: testBook.id } })
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.book.id).toBe(testBook.id)
      expect(data.book.title).toBe('Single Book Test')
      expect(data.book.description).toBe('Test book for individual operations')
      expect(data.book.genre).toBe('Technical')
      expect(data.book.status).toBe('outline')
      expect(data.book.currentWordCount).toBe(2500)
      expect(data.book.targetWordCount).toBe(40000)

      // Check settings are included
      expect(data.book.settings).toBeDefined()
      expect(data.book.settings.writingStyle).toBe('Technical and detailed')
      expect(data.book.settings.targetAudience).toBe('Developers')
      expect(data.book.settings.tone).toBe('Professional')
    })

    test('should return 404 for non-existent book', async () => {
      const { GET } = await import('../../../src/app/api/books/[bookId]/route')
      
      const fakeId = '00000000-0000-0000-0000-000000000000'
      const request = new NextRequest(`http://localhost:3000/api/books/${fakeId}`, {
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await GET(request, { params: { bookId: fakeId } })
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toContain('not found')
    })

    test('should enforce user isolation - cannot access other user books', async () => {
      // Create another user and book
      const encryptedKey = await encryptApiKey('sk-ant-api03-other-user')
      const [otherUser] = await db.insert(users).values({
        email: `other-user-${Date.now()}@example.com`,
        name: 'Other User',
        anthropicApiKey: encryptedKey
      }).returning()

      const [otherBook] = await db.insert(books).values({
        userId: otherUser.id,
        title: 'Other User Book',
        status: 'draft'
      }).returning()

      const { GET } = await import('../../../src/app/api/books/[bookId]/route')
      
      // Try to access other user's book with our session
      const request = new NextRequest(`http://localhost:3000/api/books/${otherBook.id}`, {
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await GET(request, { params: { bookId: otherBook.id } })
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toContain('not found')

      // Cleanup
      await db.delete(users).where(eq(users.id, otherUser.id))
    })
  })

  describe('PUT /api/books/[bookId]', () => {
    beforeEach(async () => {
      const [book] = await db.insert(books).values({
        userId: testUser.id,
        title: 'Update Test Book',
        description: 'Original description',
        status: 'draft',
        currentWordCount: 1000,
        targetWordCount: 30000
      }).returning()
      testBook = book

      await db.insert(bookSettings).values({
        bookId: testBook.id,
        writingStyle: 'Original style',
        targetAudience: 'Original audience'
      })
    })

    test('should update book information and settings', async () => {
      const { PUT } = await import('../../../src/app/api/books/[bookId]/route')
      
      const updateData = {
        title: 'Updated Book Title',
        description: 'Updated description',
        genre: 'Updated Genre',
        targetWordCount: 45000,
        status: 'outline',
        writingStyle: 'Updated writing style',
        targetAudience: 'Updated audience',
        tone: 'Updated tone'
      }

      const request = new NextRequest(`http://localhost:3000/api/books/${testBook.id}`, {
        method: 'PUT',
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify(updateData)
      })

      const response = await PUT(request, { params: { bookId: testBook.id } })
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.book.title).toBe('Updated Book Title')
      expect(data.book.description).toBe('Updated description')
      expect(data.book.genre).toBe('Updated Genre')
      expect(data.book.targetWordCount).toBe(45000)
      expect(data.book.status).toBe('outline')

      // Verify database was updated
      const [updatedBook] = await db.select().from(books).where(eq(books.id, testBook.id))
      expect(updatedBook.title).toBe('Updated Book Title')
      expect(updatedBook.updatedAt.getTime()).toBeGreaterThan(testBook.updatedAt.getTime())

      // Verify settings were updated
      const [updatedSettings] = await db.select().from(bookSettings).where(eq(bookSettings.bookId, testBook.id))
      expect(updatedSettings.writingStyle).toBe('Updated writing style')
      expect(updatedSettings.targetAudience).toBe('Updated audience')
      expect(updatedSettings.tone).toBe('Updated tone')
    })

    test('should allow partial updates', async () => {
      const { PUT } = await import('../../../src/app/api/books/[bookId]/route')
      
      const updateData = {
        title: 'Partially Updated Title'
      }

      const request = new NextRequest(`http://localhost:3000/api/books/${testBook.id}`, {
        method: 'PUT',
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify(updateData)
      })

      const response = await PUT(request, { params: { bookId: testBook.id } })
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.book.title).toBe('Partially Updated Title')
      expect(data.book.description).toBe('Original description') // Should remain unchanged
    })
  })

  describe('DELETE /api/books/[bookId]', () => {
    beforeEach(async () => {
      const [book] = await db.insert(books).values({
        userId: testUser.id,
        title: 'Book To Delete',
        status: 'draft'
      }).returning()
      testBook = book

      await db.insert(bookSettings).values({
        bookId: testBook.id,
        writingStyle: 'Some style'
      })
    })

    test('should delete book and all associated data', async () => {
      const { DELETE } = await import('../../../src/app/api/books/[bookId]/route')
      
      const request = new NextRequest(`http://localhost:3000/api/books/${testBook.id}`, {
        method: 'DELETE',
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await DELETE(request, { params: { bookId: testBook.id } })
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.message).toContain('deleted')

      // Verify book is deleted
      const deletedBook = await db.select().from(books).where(eq(books.id, testBook.id))
      expect(deletedBook).toHaveLength(0)

      // Verify settings are deleted (cascade delete should handle this)
      const deletedSettings = await db.select().from(bookSettings).where(eq(bookSettings.bookId, testBook.id))
      expect(deletedSettings).toHaveLength(0)
    })

    test('should return 404 when trying to delete non-existent book', async () => {
      const { DELETE } = await import('../../../src/app/api/books/[bookId]/route')
      
      const fakeId = '00000000-0000-0000-0000-000000000000'
      const request = new NextRequest(`http://localhost:3000/api/books/${fakeId}`, {
        method: 'DELETE',
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await DELETE(request, { params: { bookId: fakeId } })
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toContain('not found')
    })
  })

  describe('Book Statistics Endpoints', () => {
    beforeEach(async () => {
      // Create test book with some data
      const [book] = await db.insert(books).values({
        userId: testUser.id,
        title: 'Stats Test Book',
        status: 'writing',
        currentWordCount: 15000,
        targetWordCount: 50000
      }).returning()
      testBook = book
    })

    test('should get book statistics', async () => {
      const { GET } = await import('../../../src/app/api/books/[bookId]/stats/route')
      
      const request = new NextRequest(`http://localhost:3000/api/books/${testBook.id}/stats`, {
        headers: {
          'authorization': `Bearer ${testSession.sessionToken}`,
          'content-type': 'application/json'
        }
      })

      const response = await GET(request, { params: { bookId: testBook.id } })
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.stats).toBeDefined()
      expect(data.stats.currentWordCount).toBe(15000)
      expect(data.stats.targetWordCount).toBe(50000)
      expect(data.stats.progress).toBeCloseTo(0.3) // 15000/50000 = 0.3
      expect(data.stats.status).toBe('writing')
    })
  })
})