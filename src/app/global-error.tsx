'use client'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html>
      <body>
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="bg-white shadow-lg rounded-lg p-8 max-w-md mx-auto">
              <div className="text-red-500 text-6xl mb-4">💥</div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">
                Critical Error
              </h2>
              <p className="text-gray-600 mb-6">
                A critical error occurred that prevented the application from loading properly.
              </p>
              <button 
                onClick={reset}
                className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
              >
                Try again
              </button>
              {error.digest && (
                <p className="text-xs text-gray-400 mt-4">
                  Error ID: {error.digest}
                </p>
              )}
            </div>
          </div>
        </div>
      </body>
    </html>
  )
}