'use client'

import { useState, useTransition } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'

export default function SignInPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const callbackUrl = searchParams.get('callbackUrl') || '/'
  
  const [isPending, startTransition] = useTransition()
  const [showApiKey, setShowApiKey] = useState(false)
  const [formData, setFormData] = useState({
    email: '',
    anthropicApiKey: ''
  })
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    startTransition(async () => {
      try {
        const result = await signIn('anthropic-credentials', {
          email: formData.email,
          anthropicApiKey: formData.anthropicApiKey,
          redirect: false,
        })

        if (result?.error) {
          setError('Invalid email or API key. Please check your credentials.')
        } else if (result?.ok) {
          router.push(callbackUrl)
          router.refresh()
        }
      } catch (err) {
        setError('An unexpected error occurred. Please try again.')
      }
    })
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">BookAI</h1>
          <h2 className="text-xl text-gray-600">Sign in to your account</h2>
          <p className="mt-2 text-sm text-gray-500">
            Enter your email and Anthropic API key to continue
          </p>
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <Label htmlFor="email">Email address</Label>
              <div className="mt-1">
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={formData.email}
                  onChange={handleInputChange}
                  className="block w-full"
                  placeholder="you@example.com"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="anthropicApiKey">Anthropic API Key</Label>
              <div className="mt-1 relative">
                <Input
                  id="anthropicApiKey"
                  name="anthropicApiKey"
                  type={showApiKey ? 'text' : 'password'}
                  required
                  value={formData.anthropicApiKey}
                  onChange={handleInputChange}
                  className="block w-full pr-10"
                  placeholder="sk-ant-api03-..."
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowApiKey(!showApiKey)}
                >
                  {showApiKey ? (
                    <EyeOff className="h-4 w-4 text-gray-400" />
                  ) : (
                    <Eye className="h-4 w-4 text-gray-400" />
                  )}
                </button>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Your API key is encrypted and stored securely
              </p>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-4 flex items-start">
                <AlertCircle className="h-4 w-4 text-red-400 mt-0.5 mr-3 flex-shrink-0" />
                <div className="text-sm text-red-700">{error}</div>
              </div>
            )}

            <div>
              <Button
                type="submit"
                className="w-full"
                disabled={isPending}
              >
                {isPending ? 'Signing in...' : 'Sign in'}
              </Button>
            </div>
          </form>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">New to BookAI?</span>
              </div>
            </div>
            <div className="mt-6 text-center">
              <p className="text-sm text-gray-600">
                {"Don't have an account? Sign in with your Anthropic API key to create one automatically."}
              </p>
            </div>
          </div>

          <div className="mt-8 border-t border-gray-200 pt-6">
            <div className="text-xs text-gray-500 space-y-2">
              <p className="font-medium">How to get your Anthropic API Key:</p>
              <ol className="list-decimal list-inside space-y-1 ml-2">
                <li>Go to console.anthropic.com</li>
                <li>Sign up or log in to your account</li>
                <li>Navigate to API Keys section</li>
                <li>Create a new API key</li>
                <li>Copy and paste it above</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}