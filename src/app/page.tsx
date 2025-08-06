import { testConnection } from '@/lib/db'

export default async function HomePage() {
  const dbConnected = await testConnection()
  
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          BookAI
        </h1>
        <p className="text-lg text-gray-600 mb-8">
          AI-Powered Book Creation Platform
        </p>
        <div className="bg-white shadow-lg rounded-lg p-6 max-w-md mx-auto">
          <h2 className="text-xl font-semibold mb-4">System Status</h2>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span>Database Connection:</span>
              <span className={`px-2 py-1 rounded text-sm ${
                dbConnected 
                  ? 'bg-green-100 text-green-800' 
                  : 'bg-red-100 text-red-800'
              }`}>
                {dbConnected ? '✅ Connected' : '❌ Disconnected'}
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
          Phase 1 MVP - Database Setup Complete
        </p>
      </div>
    </main>
  )
}