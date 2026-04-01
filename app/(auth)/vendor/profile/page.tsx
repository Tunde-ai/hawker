import { getVendorProfile } from './actions'
import ProfileForm from './ProfileForm'

export const metadata = {
  title: 'Edit Vendor Profile | HAWKER',
}

export default async function VendorProfilePage() {
  const vendor = await getVendorProfile()

  return (
    <div className="max-w-2xl mx-auto py-8 px-4">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Edit Vendor Profile</h1>
      <ProfileForm vendor={vendor} />
    </div>
  )
}
