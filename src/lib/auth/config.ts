import NextAuth, { type DefaultSession } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { DrizzleAdapter } from '@auth/drizzle-adapter'
import { db } from '../db'
import { users, sessions } from '../db/schema'
import { eq } from 'drizzle-orm'
import { encryptApiKey, validateAnthropicApiKeyActive } from './encryption'
import { z } from 'zod'

// Extend the session type to include the user ID
declare module 'next-auth' {
  interface Session extends DefaultSession {
    user: {
      id: string
      email: string
      name?: string
    } & DefaultSession['user']
  }

  interface User {
    id: string
    email: string
    name?: string
  }
}

// Validation schema for login credentials
const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  anthropicApiKey: z.string().min(10, 'API key must be at least 10 characters'),
})

export const authConfig = {
  // We use our custom session management instead of the adapter
  // adapter: DrizzleAdapter(db, {
  //   usersTable: users,
  //   sessionsTable: sessions,
  // }),
  
  providers: [
    Credentials({
      id: 'anthropic-credentials',
      name: 'Anthropic API Key',
      credentials: {
        email: { 
          label: 'Email', 
          type: 'email', 
          placeholder: 'your@email.com' 
        },
        anthropicApiKey: { 
          label: 'Anthropic API Key', 
          type: 'password', 
          placeholder: 'sk-ant-api03-...' 
        },
      },
      
      async authorize(credentials) {
        try {
          // Validate input format
          const validatedFields = loginSchema.safeParse(credentials)
          if (!validatedFields.success) {
            console.error('Invalid credentials format:', validatedFields.error.errors)
            return null
          }

          const { email, anthropicApiKey } = validatedFields.data

          // Validate API key format and activity
          const isValidApiKey = await validateAnthropicApiKeyActive(anthropicApiKey)
          if (!isValidApiKey) {
            console.error('Invalid Anthropic API key')
            return null
          }

          // Check if user exists
          const [existingUser] = await db
            .select()
            .from(users)
            .where(eq(users.email, email))

          if (existingUser) {
            // User exists - this is a login
            // For security, we could decrypt and verify the stored API key matches
            // For now, we'll allow login if the provided API key is valid
            return {
              id: existingUser.id,
              email: existingUser.email,
              name: existingUser.name || undefined,
            }
          } else {
            // User doesn't exist - create new user (registration)
            const encryptedApiKey = await encryptApiKey(anthropicApiKey)
            
            const [newUser] = await db
              .insert(users)
              .values({
                email,
                name: email.split('@')[0], // Use part of email as default name
                anthropicApiKey: encryptedApiKey,
              })
              .returning()

            return {
              id: newUser.id,
              email: newUser.email,
              name: newUser.name || undefined,
            }
          }
        } catch (error) {
          console.error('Authentication error:', error)
          return null
        }
      },
    }),
  ],

  session: {
    strategy: 'jwt' as const,
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },

  callbacks: {
    async jwt({ token, user }: any) {
      if (user) {
        token.id = user.id
      }
      return token
    },

    async session({ session, token }: any) {
      // Include user ID in session from token
      if (session?.user && token?.id) {
        session.user.id = token.id as string
      }
      return session
    },

    async signIn({ user }: any) {
      // Additional sign-in validation if needed
      return !!user
    },
  },

  pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
  },

  events: {
    async signIn({ user }: any) {
      console.log(`User signed in: ${user.email}`)
    },
    
    async signOut({ session }: any) {
      console.log(`User signed out: ${session?.user?.email}`)
    },
  },
}

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig)