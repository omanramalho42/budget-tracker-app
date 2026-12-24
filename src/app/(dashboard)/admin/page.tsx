import { notFound } from 'next/navigation'
import { isAdmin } from '@/lib/admin'
import AdminDashboard from './_components/admin-dashboard'

export default async function AdminPage() {
  if (!(await isAdmin())) notFound()
  return <div data-tour="page"><AdminDashboard /></div>
}
