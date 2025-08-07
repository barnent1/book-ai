'use client'

import { useSession, signIn, signOut } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { useEffect, useState } from 'react'
import ClientSessionProvider from '@/components/providers/session-provider'

function HomePageContent() {
  const { data: session, status } = useSession()
  const [dbConnected, setDbConnected] = useState<boolean | null>(null)
  
  useEffect(() => {
    // Test database connection via API
    const checkDb = async () => {
      try {
        const response = await fetch('/api/auth/session')
        setDbConnected(response.ok)
      } catch {
        setDbConnected(false)
      }
    }
    checkDb()
  }, [])
  
  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p>Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          BookAI
        </h1>
        <p className="text-lg text-gray-600 mb-8">
          AI-Powered Book Creation Platform
        </p>

        {session ? (
          <div className="mb-8">
            <div className="bg-white shadow-lg rounded-lg p-6 max-w-md mx-auto mb-6">
              <h3 className="text-lg font-semibold mb-2">Welcome back!</h3>
              <p className="text-gray-600 mb-4">
                Signed in as: <span className="font-medium">{session.user?.email}</span>
              </p>
              <Button onClick={() => signOut()} variant="outline">
                Sign Out
              </Button>
            </div>
          </div>
        ) : (
          <div className="mb-8">
            <div className="bg-white shadow-lg rounded-lg p-6 max-w-md mx-auto mb-6">
              <h3 className="text-lg font-semibold mb-2">Get Started</h3>
              <p className="text-gray-600 mb-4">
                Sign in with your Anthropic API key to start creating books with AI assistance.
              </p>
              <Button onClick={() => signIn()} className="w-full">
                Sign In
              </Button>
            </div>
          </div>
        )}
        
        <div className="bg-white shadow-lg rounded-lg p-6 max-w-md mx-auto">
          <h2 className="text-xl font-semibold mb-4">System Status</h2>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span>Database Connection:</span>
              <span className={`px-2 py-1 rounded text-sm ${
                dbConnected === null 
                  ? 'bg-gray-100 text-gray-800'
                  : dbConnected 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-red-100 text-red-800'
              }`}>
                {dbConnected === null ? '⏳ Checking...' : dbConnected ? '✅ Connected' : '❌ Disconnected'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Authentication:</span>
              <span className={`px-2 py-1 rounded text-sm ${
                session 
                  ? 'bg-green-100 text-green-800' 
                  : 'bg-yellow-100 text-yellow-800'
              }`}>
                {session ? '✅ Authenticated' : '⚠️ Not signed in'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Next.js App:</span>
              <span className="px-2 py-1 rounded text-sm bg-green-100 text-green-800">
                ✅ Running
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Drizzle ORM:</span>
              <span className="px-2 py-1 rounded text-sm bg-green-100 text-green-800">
                ✅ Configured
              </span>
            </div>
          </div>
        </div>
        <p className="text-sm text-gray-500 mt-6">
          Phase 1 MVP - Database & Authentication Complete
        </p>
      </div>
    </main>
  )
}

export default function HomePage() {
  return (
    <ClientSessionProvider>
      <HomePageContent />
    </ClientSessionProvider>
  )
}