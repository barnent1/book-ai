import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

// Users table for authentication and account management
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  name: varchar('name', { length: 255 }),
  anthropicApiKey: text('anthropic_api_key'), // Will be encrypted in app layer
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  lastLogin: timestamp('last_login'),
})

// User sessions for NextAuth.js integration
export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  sessionToken: varchar('session_token', { length: 255 }).notNull().unique(),
  expires: timestamp('expires').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
})

// Books table for multi-book project support
export const books = pgTable('books', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title: varchar('title', { length: 500 }).notNull(),
  description: text('description'),
  genre: varchar('genre', { length: 100 }),
  targetWordCount: integer('target_word_count'),
  currentWordCount: integer('current_word_count').default(0),
  status: varchar('status', { length: 50 }).default('draft'), // draft, outline, writing, completed
  coverImageUrl: text('cover_image_url'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  lastAccessed: timestamp('last_accessed').defaultNow(),
}, (table) => ({
  userStatusIdx: index('books_user_status_updated').on(table.userId, table.status, table.updatedAt),
}))

// Book metadata and settings
export const bookSettings = pgTable('book_settings', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookId: uuid('book_id').references(() => books.id, { onDelete: 'cascade' }).notNull(),
  writingStyle: text('writing_style'), // AI instructions for consistent style
  targetAudience: varchar('target_audience', { length: 200 }),
  tone: varchar('tone', { length: 100 }),
  contextSummary: text('context_summary'), // Compressed book context for AI
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
})

// Research items stored as individual markdown files
export const researchItems = pgTable('research_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookId: uuid('book_id').references(() => books.id, { onDelete: 'cascade' }).notNull(),
  title: varchar('title', { length: 500 }).notNull(),
  content: text('content').notNull(), // Markdown content
  category: varchar('category', { length: 100 }),
  tags: jsonb('tags'), // JSON array of tags
  sourceUrl: text('source_url'),
  wordCount: integer('word_count'),
  filePath: varchar('file_path', { length: 1000 }), // Path to markdown file on filesystem
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  bookCategoryIdx: index('research_book_category').on(table.bookId, table.category),
  bookUpdatedIdx: index('research_items_book_updated').on(table.bookId, table.updatedAt),
  tagsIdx: index('research_tags_gin').on(table.tags),
}))

// Book outlines with hierarchical structure
export const outlines = pgTable('outlines', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookId: uuid('book_id').references(() => books.id, { onDelete: 'cascade' }).notNull(),
  title: varchar('title', { length: 500 }).notNull(),
  structure: jsonb('structure').notNull(), // Hierarchical outline structure
  version: integer('version').default(1),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  activeIdx: index('outlines_active').on(table.bookId, table.updatedAt).where({ isActive: true }),
}))

// Outline items for granular management
export const outlineItems = pgTable('outline_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  outlineId: uuid('outline_id').references(() => outlines.id, { onDelete: 'cascade' }).notNull(),
  parentId: uuid('parent_id').references(() => outlineItems.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 500 }).notNull(),
  description: text('description'),
  itemType: varchar('item_type', { length: 50 }).notNull(), // chapter, section, subsection
  orderIndex: integer('order_index').notNull(),
  estimatedWordCount: integer('estimated_word_count'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  hierarchyIdx: index('outline_items_hierarchy').on(table.outlineId, table.parentId, table.orderIndex),
}))

// Book chapters generated from outlines
export const chapters = pgTable('chapters', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookId: uuid('book_id').references(() => books.id, { onDelete: 'cascade' }).notNull(),
  outlineItemId: uuid('outline_item_id').references(() => outlineItems.id, { onDelete: 'set null' }),
  title: varchar('title', { length: 500 }).notNull(),
  content: text('content').notNull(), // Markdown content
  chapterNumber: integer('chapter_number'),
  wordCount: integer('word_count'),
  status: varchar('status', { length: 50 }).default('draft'), // draft, review, completed
  aiGenerated: boolean('ai_generated').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  bookOrderIdx: index('chapters_book_order').on(table.bookId, table.chapterNumber),
  bookStatusNumberIdx: index('chapters_book_status_number').on(table.bookId, table.status, table.chapterNumber),
}))

// Chapter versions for edit history
export const chapterVersions = pgTable('chapter_versions', {
  id: uuid('id').primaryKey().defaultRandom(),
  chapterId: uuid('chapter_id').references(() => chapters.id, { onDelete: 'cascade' }).notNull(),
  content: text('content').notNull(),
  wordCount: integer('word_count'),
  versionNumber: integer('version_number').notNull(),
  changeSummary: text('change_summary'),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  historyIdx: index('chapter_versions_history').on(table.chapterId, table.versionNumber),
}))

// Chat conversations for each book
export const conversations = pgTable('conversations', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookId: uuid('book_id').references(() => books.id, { onDelete: 'cascade' }).notNull(),
  title: varchar('title', { length: 500 }),
  contextType: varchar('context_type', { length: 50 }).notNull(), // research, outline, writing, editing
  totalTokens: integer('total_tokens').default(0),
  lastMessageAt: timestamp('last_message_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  bookTypeIdx: index('conversations_book_type').on(table.bookId, table.contextType),
  activeIdx: index('conversations_active').on(table.bookId, table.lastMessageAt).where({ totalTokens: 0 }),
}))

// Individual messages in conversations
export const messages = pgTable('messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  conversationId: uuid('conversation_id').references(() => conversations.id, { onDelete: 'cascade' }).notNull(),
  role: varchar('role', { length: 20 }).notNull(), // user, assistant, system
  content: text('content').notNull(),
  tokens: integer('tokens'),
  messageIndex: integer('message_index').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  conversationOrderIdx: index('messages_conversation_order').on(table.conversationId, table.messageIndex),
}))

// Context snapshots for auto-compacting
export const contextSnapshots = pgTable('context_snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  conversationId: uuid('conversation_id').references(() => conversations.id, { onDelete: 'cascade' }).notNull(),
  compressedContext: text('compressed_context').notNull(),
  originalTokenCount: integer('original_token_count'),
  compressedTokenCount: integer('compressed_token_count'),
  createdAt: timestamp('created_at').defaultNow(),
})

// Application settings and feature flags
export const appSettings = pgTable('app_settings', {
  id: uuid('id').primaryKey().defaultRandom(),
  key: varchar('key', { length: 100 }).notNull().unique(),
  value: jsonb('value').notNull(),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
})

// User activity logging
export const userActivities = pgTable('user_activities', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  bookId: uuid('book_id').references(() => books.id, { onDelete: 'cascade' }),
  activityType: varchar('activity_type', { length: 100 }).notNull(),
  details: jsonb('details'),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  userTimeIdx: index('user_activities_user_time').on(table.userId, table.createdAt),
  bookTypeIdx: index('user_activities_book_type').on(table.bookId, table.activityType),
}))

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  books: many(books),
  activities: many(userActivities),
}))

export const booksRelations = relations(books, ({ one, many }) => ({
  user: one(users, { fields: [books.userId], references: [users.id] }),
  settings: one(bookSettings),
  researchItems: many(researchItems),
  outlines: many(outlines),
  chapters: many(chapters),
  conversations: many(conversations),
  activities: many(userActivities),
}))

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  book: one(books, { fields: [conversations.bookId], references: [books.id] }),
  messages: many(messages),
  snapshots: many(contextSnapshots),
}))

export const chaptersRelations = relations(chapters, ({ one, many }) => ({
  book: one(books, { fields: [chapters.bookId], references: [books.id] }),
  outlineItem: one(outlineItems, { fields: [chapters.outlineItemId], references: [outlineItems.id] }),
  versions: many(chapterVersions),
}))

export const outlinesRelations = relations(outlines, ({ one, many }) => ({
  book: one(books, { fields: [outlines.bookId], references: [books.id] }),
  items: many(outlineItems),
}))

export const outlineItemsRelations = relations(outlineItems, ({ one, many }) => ({
  outline: one(outlines, { fields: [outlineItems.outlineId], references: [outlines.id] }),
  parent: one(outlineItems, { fields: [outlineItems.parentId], references: [outlineItems.id] }),
  children: many(outlineItems),
  chapters: many(chapters),
}))