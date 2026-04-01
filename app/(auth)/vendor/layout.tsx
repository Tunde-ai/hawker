import Link from 'next/link'

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <nav className="flex gap-4 p-4 border-b">
        <Link href="/vendor/profile">Profile</Link>
        <Link href="/vendor/applications">Applications</Link>
        <Link href="/vendor/calendar">Calendar</Link>
      </nav>
      <main>{children}</main>
    </div>
  )
}
