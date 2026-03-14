import Sidebar from '@/components/Sidebar'

export default function DashboardLayout({ children }) {
  return (
    <div>
      <Sidebar />
      <main className="main-content">{children}</main>
    </div>
  )
}
