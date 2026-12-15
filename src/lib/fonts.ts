import { Geist, Geist_Mono } from 'next/font/google'

const geistSans = Geist({
  variable: '--font-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

// For every <html>: the app, the setup screen and the global error page
export const HTML_CLASS = `dark ${geistSans.variable} ${geistMono.variable} h-full antialiased`
