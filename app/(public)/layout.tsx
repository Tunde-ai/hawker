// Public layout — no auth checks needed here.
// Clerk middleware handles route protection globally.
// This group contains pages accessible without authentication.

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
