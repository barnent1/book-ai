# API Specification

This is the API specification for the spec detailed in @.agent-os/specs/2025-08-06-phase-1-mvp/spec.md

> Created: 2025-08-06
> Version: 1.0.0

## Endpoints

### Authentication Endpoints

#### POST /api/auth/signin
**Description**: User authentication with NextAuth.js
**Request Body**:
```typescript
{
  email: string;
  anthropicApiKey: string;
}
```
**Response**:
```typescript
{
  user: {
    id: string;
    email: string;
    name?: string;
  };
  session: {
    sessionToken: string;
    expires: string;
  };
}
```

#### POST /api/auth/signout
**Description**: User logout and session cleanup
**Response**: `{ success: boolean }`

### Book Management Endpoints

#### GET /api/books
**Description**: Retrieve all books for authenticated user
**Query Parameters**:
- `status?`: Filter by book status (draft, outline, writing, completed)
- `limit?`: Number of books to return (default: 50)
- `offset?`: Pagination offset

**Response**:
```typescript
{
  books: Array<{
    id: string;
    title: string;
    description?: string;
    status: string;
    currentWordCount: number;
    targetWordCount?: number;
    createdAt: string;
    updatedAt: string;
    lastAccessed: string;
  }>;
  total: number;
}
```

#### POST /api/books
**Description**: Create a new book project
**Request Body**:
```typescript
{
  title: string;
  description?: string;
  genre?: string;
  targetWordCount?: number;
  writingStyle?: string;
  targetAudience?: string;
  tone?: string;
}
```

#### GET /api/books/[bookId]
**Description**: Get detailed book information
**Response**:
```typescript
{
  book: {
    id: string;
    title: string;
    description?: string;
    genre?: string;
    status: string;
    currentWordCount: number;
    targetWordCount?: number;
    settings: {
      writingStyle?: string;
      targetAudience?: string;
      tone?: string;
      contextSummary?: string;
    };
    createdAt: string;
    updatedAt: string;
  };
}
```

#### PUT /api/books/[bookId]
**Description**: Update book information and settings
**Request Body**: Partial book object with fields to update

#### DELETE /api/books/[bookId]
**Description**: Delete a book and all associated data
**Response**: `{ success: boolean }`

### Research Endpoints

#### GET /api/books/[bookId]/research
**Description**: Get all research items for a book
**Query Parameters**:
- `category?`: Filter by category
- `tags?`: Filter by tags (comma-separated)
- `search?`: Full-text search query
- `limit?`: Number of items (default: 100)
- `offset?`: Pagination offset

**Response**:
```typescript
{
  researchItems: Array<{
    id: string;
    title: string;
    content: string;
    category?: string;
    tags?: string[];
    sourceUrl?: string;
    wordCount: number;
    createdAt: string;
    updatedAt: string;
  }>;
  total: number;
}
```

#### POST /api/books/[bookId]/research
**Description**: Create a new research item
**Request Body**:
```typescript
{
  title: string;
  content: string;
  category?: string;
  tags?: string[];
  sourceUrl?: string;
}
```

#### GET /api/books/[bookId]/research/[itemId]
**Description**: Get specific research item content
**Response**: Research item object

#### PUT /api/books/[bookId]/research/[itemId]
**Description**: Update research item
**Request Body**: Partial research item object

#### DELETE /api/books/[bookId]/research/[itemId]
**Description**: Delete research item
**Response**: `{ success: boolean }`

#### GET /api/books/[bookId]/research/search
**Description**: Advanced search across research items
**Query Parameters**:
- `q`: Search query
- `fields?`: Fields to search (title, content, tags)
- `limit?`: Results limit

### Outline Endpoints

#### GET /api/books/[bookId]/outline
**Description**: Get active outline for book
**Response**:
```typescript
{
  outline: {
    id: string;
    title: string;
    structure: object; // Hierarchical outline structure
    version: number;
    items: Array<{
      id: string;
      title: string;
      description?: string;
      itemType: 'chapter' | 'section' | 'subsection';
      orderIndex: number;
      estimatedWordCount?: number;
      notes?: string;
      children?: Array<OutlineItem>;
    }>;
    createdAt: string;
    updatedAt: string;
  };
}
```

#### POST /api/books/[bookId]/outline
**Description**: Create or update book outline
**Request Body**:
```typescript
{
  title: string;
  structure: object;
  items: Array<{
    title: string;
    description?: string;
    itemType: 'chapter' | 'section' | 'subsection';
    parentId?: string;
    orderIndex: number;
    estimatedWordCount?: number;
    notes?: string;
  }>;
}
```

#### PUT /api/books/[bookId]/outline/[outlineId]
**Description**: Update specific outline
**Request Body**: Partial outline object

#### POST /api/books/[bookId]/outline/items
**Description**: Add new outline item
**Request Body**:
```typescript
{
  title: string;
  description?: string;
  itemType: 'chapter' | 'section' | 'subsection';
  parentId?: string;
  orderIndex: number;
  estimatedWordCount?: number;
}
```

### Chapter Management Endpoints

#### GET /api/books/[bookId]/chapters
**Description**: Get all chapters for a book
**Query Parameters**:
- `status?`: Filter by chapter status
- `includeContent?`: Include full chapter content (default: false)

**Response**:
```typescript
{
  chapters: Array<{
    id: string;
    title: string;
    content?: string; // Only if includeContent=true
    chapterNumber: number;
    wordCount: number;
    status: 'draft' | 'review' | 'completed';
    aiGenerated: boolean;
    outlineItemId?: string;
    createdAt: string;
    updatedAt: string;
  }>;
}
```

#### POST /api/books/[bookId]/chapters
**Description**: Create a new chapter
**Request Body**:
```typescript
{
  title: string;
  content?: string;
  chapterNumber: number;
  outlineItemId?: string;
}
```

#### POST /api/books/[bookId]/chapters/batch
**Description**: Generate multiple chapters from outline
**Request Body**:
```typescript
{
  outlineItemIds: string[];
  generationInstructions?: string;
}
```

**Response**:
```typescript
{
  jobId: string; // For tracking batch generation progress
  estimatedTime: number; // Seconds
}
```

#### GET /api/books/[bookId]/chapters/[chapterId]
**Description**: Get specific chapter with full content
**Response**: Complete chapter object

#### PUT /api/books/[bookId]/chapters/[chapterId]
**Description**: Update chapter content
**Request Body**: Partial chapter object

#### DELETE /api/books/[bookId]/chapters/[chapterId]
**Description**: Delete chapter
**Response**: `{ success: boolean }`

### AI Chat Endpoints

#### GET /api/books/[bookId]/conversations
**Description**: Get conversation history for book
**Query Parameters**:
- `contextType?`: Filter by context type (research, outline, writing, editing)
- `limit?`: Number of conversations (default: 20)

**Response**:
```typescript
{
  conversations: Array<{
    id: string;
    title?: string;
    contextType: string;
    totalTokens: number;
    lastMessageAt: string;
    messageCount: number;
    createdAt: string;
  }>;
}
```

#### POST /api/books/[bookId]/chat
**Description**: Send message to AI for book context
**Request Body**:
```typescript
{
  message: string;
  contextType: 'research' | 'outline' | 'writing' | 'editing';
  conversationId?: string;
  chapterId?: string; // For chapter-specific editing
}
```

**Response**: Server-Sent Events stream
```typescript
// Streaming response chunks
{
  type: 'token' | 'complete' | 'error';
  content: string;
  conversationId?: string;
  messageId?: string;
}
```

#### GET /api/books/[bookId]/conversations/[conversationId]/messages
**Description**: Get messages from specific conversation
**Response**:
```typescript
{
  messages: Array<{
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    tokens: number;
    messageIndex: number;
    createdAt: string;
  }>;
  totalTokens: number;
}
```

### Utility Endpoints

#### GET /api/books/[bookId]/export
**Description**: Export book content in various formats
**Query Parameters**:
- `format`: Export format (markdown, json, txt)
- `includeResearch?`: Include research items (default: false)
- `includeOutline?`: Include outline (default: true)

**Response**: File download or structured data

#### POST /api/books/[bookId]/duplicate
**Description**: Create a copy of an existing book
**Request Body**:
```typescript
{
  newTitle: string;
  includeResearch?: boolean;
  includeChapters?: boolean;
}
```

#### GET /api/books/[bookId]/stats
**Description**: Get book statistics
**Response**:
```typescript
{
  wordCount: {
    total: number;
    chapters: number;
    research: number;
  };
  progress: {
    chaptersCompleted: number;
    chaptersTotal: number;
    percentComplete: number;
  };
  aiUsage: {
    totalTokens: number;
    conversationCount: number;
    lastChatAt: string;
  };
}
```

## Controllers

### AuthController
**File**: `app/api/auth/route.ts`
**Responsibilities**:
- NextAuth.js configuration and custom provider setup
- Anthropic API key validation and encryption
- User session management and persistence
- Security middleware for API key protection

**Key Methods**:
- `validateApiKey()`: Verify Anthropic API key validity
- `encryptApiKey()`: Secure storage of user API keys
- `refreshSession()`: Session token refresh logic

### BookController
**File**: `app/api/books/route.ts`
**Responsibilities**:
- Book CRUD operations with proper user isolation
- Multi-book project management
- Book settings and metadata handling
- User activity logging for book operations

**Key Methods**:
- `createBook()`: New book creation with default settings
- `updateBookContext()`: Context summary updates for AI efficiency
- `deleteBookCascade()`: Safe deletion of book and related data

### ResearchController
**File**: `app/api/books/[bookId]/research/route.ts`
**Responsibilities**:
- Research item management and file system operations
- Full-text search implementation across research content
- Category and tag-based organization
- Markdown file persistence and metadata sync

**Key Methods**:
- `searchResearch()`: Advanced search with relevance scoring
- `saveMarkdownFile()`: File system persistence with backup
- `syncMetadata()`: Database and file system consistency

### OutlineController
**File**: `app/api/books/[bookId]/outline/route.ts`
**Responsibilities**:
- Hierarchical outline structure management
- Outline versioning and history tracking
- Integration with chapter generation system
- Collaborative outline editing support

**Key Methods**:
- `buildHierarchy()`: Convert flat items to hierarchical structure
- `validateStructure()`: Ensure outline consistency and completeness
- `generateChapterPlan()`: Create chapter generation instructions from outline

### ChapterController
**File**: `app/api/books/[bookId]/chapters/route.ts`
**Responsibilities**:
- Individual and batch chapter generation
- Chapter versioning and edit history
- Integration with AI chat system for editing
- Word count tracking and progress monitoring

**Key Methods**:
- `batchGenerate()`: Queue management for multiple chapter generation
- `trackProgress()`: Real-time progress updates for long operations
- `saveVersion()`: Automatic versioning on significant edits

### ChatController
**File**: `app/api/books/[bookId]/chat/route.ts`
**Responsibilities**:
- AI conversation management with context awareness
- Server-Sent Events implementation for streaming responses
- Context window management and auto-compacting
- Integration with book data for contextual responses

**Key Methods**:
- `streamResponse()`: Real-time AI response streaming
- `manageContext()`: Context window optimization and compacting
- `injectBookContext()`: Dynamic context injection based on conversation type
- `handleContextOverflow()`: Automatic context management when approaching limits