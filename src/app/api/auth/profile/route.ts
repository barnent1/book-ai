import { NextRequest } from 'next/server'
import { withAuth, createErrorResponse, createSuccessResponse, parseRequestBody } from '@/lib/auth/middleware'
import { db } from '@/lib/db'
import { users } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

// Validation schema for profile updates
const updateProfileSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  email: z.string().email().optional(),
}).strict()

/**
 * GET /api/auth/profile
 * Get authenticated user's profile information
 */
export const GET = withAuth(async (request: NextRequest, authData) => {
  try {
    // Get user details from database (excluding encrypted API key)
    const [userProfile] = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        lastLogin: users.lastLogin
      })
      .from(users)
      .where(eq(users.id, authData.userId!))

    if (!userProfile) {
      return createErrorResponse('User profile not found', 404, 'PROFILE_NOT_FOUND')
    }

    return createSuccessResponse({
      user: {
        id: userProfile.id,
        email: userProfile.email,
        name: userProfile.name,
        createdAt: userProfile.createdAt?.toISOString(),
        updatedAt: userProfile.updatedAt?.toISOString(),
        lastLogin: userProfile.lastLogin?.toISOString()
      }
    })

  } catch (error) {
    console.error('Profile fetch error:', error)
    return createErrorResponse('Failed to fetch profile', 500, 'PROFILE_FETCH_ERROR')
  }
})

/**
 * PATCH /api/auth/profile
 * Update authenticated user's profile information
 */
export const PATCH = withAuth(async (request: NextRequest, authData) => {
  try {
    // Parse request body
    const { data: body, error: parseError } = await parseRequestBody(request)
    
    if (parseError) {
      return createErrorResponse(parseError, 400)
    }

    // Validate input
    const validationResult = updateProfileSchema.safeParse(body)
    if (!validationResult.success) {
      const errors = validationResult.error.errors.map(err => 
        `${err.path.join('.')}: ${err.message}`
      ).join(', ')
      return createErrorResponse(`Validation errors: ${errors}`, 400, 'VALIDATION_ERROR')
    }

    const updateData = validationResult.data

    // Check if there's anything to update
    if (Object.keys(updateData).length === 0) {
      return createErrorResponse('No valid fields to update', 400, 'NO_UPDATE_DATA')
    }

    // If email is being updated, check it's not already taken
    if (updateData.email) {
      const [existingUser] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, updateData.email))

      if (existingUser && existingUser.id !== authData.userId) {
        return createErrorResponse('Email already in use', 409, 'EMAIL_TAKEN')
      }
    }

    // Update user profile
    const [updatedUser] = await db
      .update(users)
      .set({
        ...updateData,
        updatedAt: new Date()
      })
      .where(eq(users.id, authData.userId!))
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        updatedAt: users.updatedAt
      })

    if (!updatedUser) {
      return createErrorResponse('Failed to update profile', 500, 'UPDATE_FAILED')
    }

    return createSuccessResponse({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        updatedAt: updatedUser.updatedAt?.toISOString()
      }
    })

  } catch (error) {
    console.error('Profile update error:', error)
    return createErrorResponse('Failed to update profile', 500, 'PROFILE_UPDATE_ERROR')
  }
})

/**
 * OPTIONS /api/auth/profile
 */
export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': process.env.NEXTAUTH_URL || 'http://localhost:3000',
      'Access-Control-Allow-Methods': 'GET, PATCH, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  })
}