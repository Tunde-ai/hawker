import { currentUser } from '@clerk/nextjs/server'
import { getUserRoles } from '@/lib/auth'

// Dashboard — protected route (AUTH-01, AUTH-02)
// Shows welcome message and the authenticated user's roles from session claims.
// Redirect to /sign-in happens automatically via middleware if not authenticated.

export default async function DashboardPage() {
  const user = await currentUser()
  const roles = await getUserRoles()

  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold mb-2">Welcome to HAWKER</h1>
      {user && (
        <p className="text-gray-600 mb-6">
          Signed in as {user.emailAddresses[0]?.emailAddress}
        </p>
      )}

      <div className="bg-white rounded-lg border border-gray-200 p-6 max-w-md">
        <h2 className="font-semibold text-gray-900 mb-3">Your Roles</h2>
        {roles.length > 0 ? (
          <p className="text-gray-700">
            Your roles:{' '}
            <span className="font-medium">{roles.join(', ')}</span>
          </p>
        ) : (
          <p className="text-gray-500 text-sm">
            No roles assigned yet. Roles are set in Clerk publicMetadata and synced via webhook.
          </p>
        )}
      </div>
    </div>
  )
}
