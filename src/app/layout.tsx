import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'BookAI - AI-Powered Book Creation',
  description: 'Create non-fiction books with AI assistance through research, outlining, and writing',
  keywords: ['AI', 'book creation', 'writing', 'non-fiction', 'research', 'outline'],
  authors: [{ name: 'BookAI Team' }],
  openGraph: {
    title: 'BookAI - AI-Powered Book Creation',
    description: 'Create non-fiction books with AI assistance through research, outlining, and writing',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className} suppressHydrationWarning>
        {children}
      </body>
    </html>
  )
}