'use client'

import { useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { AlertCircle, ArrowLeft } from 'lucide-react'
import Link from 'next/link'

export default function AuthErrorPage() {
  const searchParams = useSearchParams()
  const error = searchParams.get('error')

  const getErrorMessage = (errorType: string | null) => {
    switch (errorType) {
      case 'Configuration':
        return 'There is a problem with the server configuration.'
      case 'AccessDenied':
        return 'Access denied. You do not have permission to sign in.'
      case 'Verification':
        return 'The verification link was invalid or has expired.'
      case 'CredentialsSignin':
        return 'Invalid credentials. Please check your email and API key.'
      default:
        return 'An unknown authentication error occurred.'
    }
  }

  const getErrorDetails = (errorType: string | null) => {
    switch (errorType) {
      case 'CredentialsSignin':
        return 'Make sure your email is correct and your Anthropic API key is valid and active.'
      case 'AccessDenied':
        return 'If you believe this is an error, please contact support.'
      default:
        return 'Please try signing in again. If the problem persists, contact support.'
    }
  }

  useEffect(() => {
    // Log the error for debugging (in development)
    if (process.env.NODE_ENV === 'development') {
      console.error('Authentication error:', error)
    }
  }, [error])

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">BookAI</h1>
          <h2 className="text-xl text-gray-600">Authentication Error</h2>
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <div className="flex items-start mb-6">
            <AlertCircle className="h-6 w-6 text-red-400 mt-1 mr-3 flex-shrink-0" />
            <div>
              <h3 className="text-lg font-medium text-red-900 mb-2">
                Sign In Failed
              </h3>
              <p className="text-sm text-red-700 mb-3">
                {getErrorMessage(error)}
              </p>
              <p className="text-sm text-red-600">
                {getErrorDetails(error)}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <Link href="/auth/signin" className="block w-full">
              <Button className="w-full">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Try Again
              </Button>
            </Link>

            <Link href="/" className="block w-full">
              <Button variant="outline" className="w-full">
                Go Home
              </Button>
            </Link>
          </div>

          {error === 'CredentialsSignin' && (
            <div className="mt-8 border-t border-gray-200 pt-6">
              <div className="text-xs text-gray-500 space-y-2">
                <p className="font-medium">Troubleshooting:</p>
                <ul className="list-disc list-inside space-y-1 ml-2">
                  <li>Verify your Anthropic API key is correct</li>
                  <li>Ensure your API key has sufficient credits</li>
                  <li>Check that your API key {"hasn't"} been revoked</li>
                  <li>Try generating a new API key from console.anthropic.com</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}