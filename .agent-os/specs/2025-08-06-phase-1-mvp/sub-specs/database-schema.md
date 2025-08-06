# Database Schema

This is the database schema implementation for the spec detailed in @.agent-os/specs/2025-08-06-phase-1-mvp/spec.md

> Created: 2025-08-06
> Version: 1.0.0

## Schema Changes

### Core User Management

```sql
-- Users table for authentication and account management
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255),
  anthropic_api_key TEXT ENCRYPTED, -- Encrypted API key storage
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  last_login TIMESTAMP
);

-- User sessions for NextAuth.js integration
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  session_token VARCHAR(255) UNIQUE NOT NULL,
  expires TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
```

### Book Project Management

```sql
-- Books table for multi-book project support
CREATE TABLE books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  description TEXT,
  genre VARCHAR(100),
  target_word_count INTEGER,
  current_word_count INTEGER DEFAULT 0,
  status VARCHAR(50) DEFAULT 'draft', -- draft, outline, writing, completed
  cover_image_url TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  last_accessed TIMESTAMP DEFAULT NOW()
);

-- Book metadata and settings
CREATE TABLE book_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID REFERENCES books(id) ON DELETE CASCADE,
  writing_style TEXT, -- AI instructions for consistent style
  target_audience VARCHAR(200),
  tone VARCHAR(100),
  context_summary TEXT, -- Compressed book context for AI
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### Research System

```sql
-- Research items stored as individual markdown files
CREATE TABLE research_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID REFERENCES books(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  content TEXT NOT NULL, -- Markdown content
  category VARCHAR(100), -- user-defined category
  tags VARCHAR(500), -- JSON array of tags
  source_url TEXT,
  word_count INTEGER,
  file_path VARCHAR(1000), -- Path to markdown file on filesystem
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Full-text search index for research items
CREATE INDEX research_content_search ON research_items USING gin(to_tsvector('english', title || ' ' || content));
CREATE INDEX research_book_category ON research_items(book_id, category);
CREATE INDEX research_tags_gin ON research_items USING gin(tags::jsonb);
```

### Outline Management

```sql
-- Book outlines with hierarchical structure
CREATE TABLE outlines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID REFERENCES books(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  structure JSONB NOT NULL, -- Hierarchical outline structure
  version INTEGER DEFAULT 1,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Outline items for granular management
CREATE TABLE outline_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outline_id UUID REFERENCES outlines(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES outline_items(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  description TEXT,
  item_type VARCHAR(50) NOT NULL, -- chapter, section, subsection
  order_index INTEGER NOT NULL,
  estimated_word_count INTEGER,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX outline_items_hierarchy ON outline_items(outline_id, parent_id, order_index);
```

### Chapter and Content Management

```sql
-- Book chapters generated from outlines
CREATE TABLE chapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID REFERENCES books(id) ON DELETE CASCADE,
  outline_item_id UUID REFERENCES outline_items(id) ON DELETE SET NULL,
  title VARCHAR(500) NOT NULL,
  content TEXT NOT NULL, -- Markdown content
  chapter_number INTEGER,
  word_count INTEGER,
  status VARCHAR(50) DEFAULT 'draft', -- draft, review, completed
  ai_generated BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Chapter versions for edit history
CREATE TABLE chapter_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id UUID REFERENCES chapters(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  word_count INTEGER,
  version_number INTEGER NOT NULL,
  change_summary TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX chapters_book_order ON chapters(book_id, chapter_number);
CREATE INDEX chapter_versions_history ON chapter_versions(chapter_id, version_number);
```

### AI Conversation Context

```sql
-- Chat conversations for each book
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID REFERENCES books(id) ON DELETE CASCADE,
  title VARCHAR(500),
  context_type VARCHAR(50) NOT NULL, -- research, outline, writing, editing
  total_tokens INTEGER DEFAULT 0,
  last_message_at TIMESTAMP DEFAULT NOW(),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Individual messages in conversations
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL, -- user, assistant, system
  content TEXT NOT NULL,
  tokens INTEGER,
  message_index INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Context snapshots for auto-compacting
CREATE TABLE context_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  compressed_context TEXT NOT NULL,
  original_token_count INTEGER,
  compressed_token_count INTEGER,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX messages_conversation_order ON messages(conversation_id, message_index);
CREATE INDEX conversations_book_type ON conversations(book_id, context_type);
```

### System Tables

```sql
-- Application settings and feature flags
CREATE TABLE app_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key VARCHAR(100) UNIQUE NOT NULL,
  value JSONB NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- User activity logging
CREATE TABLE user_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  book_id UUID REFERENCES books(id) ON DELETE CASCADE,
  activity_type VARCHAR(100) NOT NULL,
  details JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX user_activities_user_time ON user_activities(user_id, created_at);
CREATE INDEX user_activities_book_type ON user_activities(book_id, activity_type);
```

## Migrations

### Initial Migration (V1)
```sql
-- Create all core tables with proper constraints and indexes
-- Enable UUID generation extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Set up full-text search configurations
CREATE TEXT SEARCH CONFIGURATION english_nostop (COPY = english);
ALTER TEXT SEARCH CONFIGURATION english_nostop DROP MAPPING FOR hword, hword_part, hword_numpart;

-- Create custom functions for updated_at triggers
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers to all tables with updated_at columns
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_books_updated_at BEFORE UPDATE ON books FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_book_settings_updated_at BEFORE UPDATE ON book_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_research_items_updated_at BEFORE UPDATE ON research_items FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_outlines_updated_at BEFORE UPDATE ON outlines FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_outline_items_updated_at BEFORE UPDATE ON outline_items FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_chapters_updated_at BEFORE UPDATE ON chapters FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_app_settings_updated_at BEFORE UPDATE ON app_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### Performance Optimization Migration (V2)
```sql
-- Add composite indexes for common query patterns
CREATE INDEX books_user_status_updated ON books(user_id, status, updated_at);
CREATE INDEX research_items_book_updated ON research_items(book_id, updated_at);
CREATE INDEX chapters_book_status_number ON chapters(book_id, status, chapter_number);

-- Add partial indexes for active records
CREATE INDEX conversations_active ON conversations(book_id, last_message_at) WHERE total_tokens > 0;
CREATE INDEX outlines_active ON outlines(book_id, updated_at) WHERE is_active = TRUE;

-- Optimize JSONB queries
CREATE INDEX book_settings_writing_style ON book_settings USING gin(writing_style gin_trgm_ops);
CREATE INDEX research_tags_partial ON research_items USING gin(tags) WHERE tags IS NOT NULL;
```

### Data Integrity Migration (V3)
```sql
-- Add check constraints for data validation
ALTER TABLE books ADD CONSTRAINT books_word_count_positive CHECK (current_word_count >= 0);
ALTER TABLE books ADD CONSTRAINT books_target_word_count_positive CHECK (target_word_count > 0);
ALTER TABLE chapters ADD CONSTRAINT chapters_word_count_positive CHECK (word_count >= 0);
ALTER TABLE chapters ADD CONSTRAINT chapters_number_positive CHECK (chapter_number > 0);
ALTER TABLE messages ADD CONSTRAINT messages_tokens_positive CHECK (tokens >= 0);
ALTER TABLE outline_items ADD CONSTRAINT outline_items_order_positive CHECK (order_index >= 0);

-- Add enum constraints for status fields
ALTER TABLE books ADD CONSTRAINT books_status_check CHECK (status IN ('draft', 'outline', 'writing', 'completed'));
ALTER TABLE chapters ADD CONSTRAINT chapters_status_check CHECK (status IN ('draft', 'review', 'completed'));
ALTER TABLE messages ADD CONSTRAINT messages_role_check CHECK (role IN ('user', 'assistant', 'system'));
```