import { createClient } from '@/lib/supabase-server'

export default async function DashboardPage() {
  const supabase = await createClient()

  const [
    { count: totalUsers },
    { count: totalClasses },
    { count: totalSessions },
    { count: todayAttendance },
    { data: recentRecords },
  ] = await Promise.all([
    supabase.from('attendance_profiles').select('*', { count: 'exact', head: true }),
    supabase.from('attendance_classes').select('*', { count: 'exact', head: true }),
    supabase.from('attendance_sessions').select('*', { count: 'exact', head: true }),
    supabase.from('attendance_records').select('*', { count: 'exact', head: true })
      .gte('clock_in_time', new Date().toISOString().split('T')[0]),
    supabase.from('attendance_records')
      .select('*, attendance_profiles(name, role), attendance_sessions(session_name, session_date, attendance_classes(name))')
      .order('clock_in_time', { ascending: false })
      .limit(10),
  ])

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-subtitle">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '32px' }}>
        <div className="stat-card">
          <div style={{ fontSize: '28px', marginBottom: '8px' }}>👥</div>
          <div className="stat-value">{totalUsers ?? 0}</div>
          <div className="stat-label">Total Users</div>
        </div>
        <div className="stat-card">
          <div style={{ fontSize: '28px', marginBottom: '8px' }}>📚</div>
          <div className="stat-value">{totalClasses ?? 0}</div>
          <div className="stat-label">Classes</div>
        </div>
        <div className="stat-card">
          <div style={{ fontSize: '28px', marginBottom: '8px' }}>🕐</div>
          <div className="stat-value">{totalSessions ?? 0}</div>
          <div className="stat-label">Sessions</div>
        </div>
        <div className="stat-card">
          <div style={{ fontSize: '28px', marginBottom: '8px' }}>✅</div>
          <div className="stat-value">{todayAttendance ?? 0}</div>
          <div className="stat-label">Today's Check-ins</div>
        </div>
      </div>

      {/* Recent attendance */}
      <div className="glass-card">
        <h2 style={{ fontSize: '16px', fontWeight: '700', marginBottom: '20px' }}>Recent Clock-ins</h2>
        {recentRecords?.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '32px 0', fontSize: '14px' }}>No clock-ins recorded yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Class</th>
                  <th>Session</th>
                  <th>Time</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentRecords?.map(record => (
                  <tr key={record.id}>
                    <td style={{ color: 'var(--text-primary)', fontWeight: '500' }}>{record.attendance_profiles?.name}</td>
                    <td><span className={`badge ${record.attendance_profiles?.role === 'teacher' ? 'badge-info' : 'badge-info'}`}>{record.attendance_profiles?.role}</span></td>
                    <td>{record.attendance_sessions?.attendance_classes?.name}</td>
                    <td>{record.attendance_sessions?.session_name || record.attendance_sessions?.session_date}</td>
                    <td>{new Date(record.clock_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                    <td>
                      <span className={`badge ${record.status === 'present' ? 'badge-success' : record.status === 'late' ? 'badge-warning' : 'badge-error'}`}>
                        {record.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
