'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

const navItems = [
  { href: '/dashboard', label: 'Overview', icon: '◈' },
  { href: '/dashboard/classes', label: 'Classes', icon: '◻' },
  { href: '/dashboard/sessions', label: 'Sessions', icon: '◷' },
  { href: '/dashboard/users', label: 'Users', icon: '◉' },
  { href: '/dashboard/reports', label: 'Reports', icon: '◈' },
]

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <div className="sidebar">
      <div className="sidebar-logo">
        <span>✦</span>
        <span style={{ color: 'var(--text-primary)' }}>Attendance</span>
      </div>

      <nav style={{ flex: 1 }}>
        {navItems.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-item ${pathname === item.href ? 'active' : ''}`}
          >
            <span style={{ fontSize: '16px', opacity: 0.8 }}>{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>

      <button
        onClick={handleSignOut}
        style={{
          display: 'flex', alignItems: 'center', gap: '10px',
          padding: '11px 12px', borderRadius: '10px',
          color: 'var(--text-muted)', fontSize: '14px', fontWeight: '500',
          cursor: 'pointer', background: 'none', border: 'none', width: '100%',
          transition: 'all 0.2s',
        }}
        onMouseOver={e => e.currentTarget.style.color = 'var(--error)'}
        onMouseOut={e => e.currentTarget.style.color = 'var(--text-muted)'}
      >
        <span>↩</span> Sign Out
      </button>
    </div>
  )
}
