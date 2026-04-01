import { UserButton } from '@clerk/nextjs'

// Authenticated layout — wraps all protected pages with a nav header.
// Clerk middleware ensures only authenticated users reach these routes.

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <span className="font-bold text-lg">HAWKER</span>
        <UserButton />
      </header>
      <main>{children}</main>
    </div>
  )
}
