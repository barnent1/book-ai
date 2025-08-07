import { NextRequest } from 'next/server'
import { validateAnthropicApiKey, validateAnthropicApiKeyActive } from '@/lib/auth/encryption'
import { parseRequestBody, createErrorResponse, createSuccessResponse } from '@/lib/auth/middleware'
import { z } from 'zod'

// Validation schema for API key validation
const validateKeySchema = z.object({
  apiKey: z.string().min(1, 'API key is required')
})

/**
 * POST /api/auth/validate-key
 * Validates Anthropic API key format and activity
 */
export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const { data: body, error: parseError } = await parseRequestBody(request)
    
    if (parseError) {
      return createErrorResponse(parseError, 400)
    }

    // Check if body exists
    if (!body || typeof body !== 'object') {
      return createErrorResponse('Request body is required', 400)
    }

    // Check for missing apiKey specifically
    if (!body.apiKey) {
      return createErrorResponse('API key is required', 400)
    }

    // Validate input
    const validationResult = validateKeySchema.safeParse(body)
    if (!validationResult.success) {
      const errors = validationResult.error.errors.map(err => err.message).join(', ')
      return createErrorResponse(errors, 400)
    }

    const { apiKey } = validationResult.data

    // Validate API key format
    const isValidFormat = await validateAnthropicApiKey(apiKey)
    if (!isValidFormat) {
      return createSuccessResponse({
        valid: false,
        error: 'Invalid API key format'
      }, 400)
    }

    // Validate API key activity (this could make an actual API call in production)
    const isActive = await validateAnthropicApiKeyActive(apiKey)
    
    if (!isActive) {
      return createSuccessResponse({
        valid: false,
        message: 'API key format is valid but key appears to be inactive',
        warning: 'Please verify your API key is active and has sufficient credits'
      })
    }

    return createSuccessResponse({
      valid: true,
      message: 'API key format is valid',
      recommendation: 'This API key appears to be properly formatted for Anthropic API'
    })

  } catch (error) {
    console.error('API key validation error:', error)
    return createErrorResponse('Failed to validate API key', 500, 'VALIDATION_ERROR')
  }
}

/**
 * OPTIONS /api/auth/validate-key
 * Handle CORS preflight requests
 */
export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': process.env.NEXTAUTH_URL || 'http://localhost:3000',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  })
}