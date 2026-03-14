'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

export default function ReportsPage() {
  const [classes, setClasses] = useState([])
  const [sessions, setSessions] = useState([])
  const [records, setRecords] = useState([])
  const [filters, setFilters] = useState({ classId: '', sessionId: '', role: '', status: '', dateFrom: '', dateTo: '' })
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    supabase.from('attendance_classes').select('id, name').then(({ data }) => setClasses(data || []))
  }, [])

  useEffect(() => {
    if (filters.classId) {
      supabase.from('attendance_sessions').select('id, session_name, session_date').eq('class_id', filters.classId).order('session_date', { ascending: false })
        .then(({ data }) => setSessions(data || []))
    } else {
      setSessions([])
    }
  }, [filters.classId])

  async function loadRecords() {
    setLoading(true)
    let query = supabase
      .from('attendance_records')
      .select('*, attendance_profiles(name, email, phone, role), attendance_sessions(session_name, session_date, start_time, attendance_classes(name))')
      .order('clock_in_time', { ascending: false })

    if (filters.sessionId) query = query.eq('session_id', filters.sessionId)
    else if (filters.classId) {
      const { data: sessIds } = await supabase.from('attendance_sessions').select('id').eq('class_id', filters.classId)
      if (sessIds?.length) query = query.in('session_id', sessIds.map(s => s.id))
    }
    if (filters.status) query = query.eq('status', filters.status)
    if (filters.dateFrom) query = query.gte('clock_in_time', filters.dateFrom)
    if (filters.dateTo) query = query.lte('clock_in_time', filters.dateTo + 'T23:59:59')

    const { data } = await query
    let result = data || []
    if (filters.role) result = result.filter(r => r.attendance_profiles?.role === filters.role)
    setRecords(result)
    setLoading(false)
  }

  async function exportCSV() {
    setExporting(true)
    const rows = [
      ['Name', 'Email', 'Phone', 'Role', 'Class', 'Session', 'Date', 'Clock-in Time', 'Status'],
      ...records.map(r => [
        r.attendance_profiles?.name,
        r.attendance_profiles?.email,
        r.attendance_profiles?.phone || '',
        r.attendance_profiles?.role,
        r.attendance_sessions?.attendance_classes?.name,
        r.attendance_sessions?.session_name || r.attendance_sessions?.session_date,
        r.attendance_sessions?.session_date,
        new Date(r.clock_in_time).toLocaleString(),
        r.status,
      ])
    ]
    const csv = rows.map(row => row.map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(',')).join('\n')
    download(csv, `attendance-report-${Date.now()}.csv`, 'text/csv')
    setExporting(false)
  }

  async function exportPDF() {
    setExporting(true)
    const { default: jsPDF } = await import('jspdf')
    const { default: autoTable } = await import('jspdf-autotable')

    const doc = new jsPDF({ orientation: 'landscape' })
    doc.setFontSize(16)
    doc.setTextColor(40, 40, 60)
    doc.text('Attendance Report', 14, 18)
    doc.setFontSize(10)
    doc.setTextColor(120, 120, 140)
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 26)

    autoTable(doc, {
      startY: 32,
      head: [['Name', 'Email', 'Role', 'Class', 'Session', 'Date', 'Time', 'Status']],
      body: records.map(r => [
        r.attendance_profiles?.name,
        r.attendance_profiles?.email,
        r.attendance_profiles?.role,
        r.attendance_sessions?.attendance_classes?.name,
        r.attendance_sessions?.session_name || r.attendance_sessions?.session_date,
        r.attendance_sessions?.session_date,
        new Date(r.clock_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        r.status,
      ]),
      styles: { fontSize: 9, cellPadding: 4 },
      headStyles: { fillColor: [124, 106, 245], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 245, 250] },
      theme: 'striped',
    })

    doc.save(`attendance-report-${Date.now()}.pdf`)
    setExporting(false)
  }

  function download(content, filename, type) {
    const blob = new Blob([content], { type })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = filename; a.click()
    URL.revokeObjectURL(url)
  }

  // Summary stats
  const total = records.length
  const present = records.filter(r => r.status === 'present').length
  const late = records.filter(r => r.status === 'late').length
  const absent = records.filter(r => r.status === 'absent').length

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">Filter and export attendance data</p>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card" style={{ marginBottom: '24px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Filters</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '16px' }}>
          <div>
            <label className="form-label">Class</label>
            <select className="glass-input" value={filters.classId} onChange={e => setFilters({...filters, classId: e.target.value, sessionId: ''})}>
              <option value="">All Classes</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Session</label>
            <select className="glass-input" value={filters.sessionId} onChange={e => setFilters({...filters, sessionId: e.target.value})} disabled={!filters.classId}>
              <option value="">All Sessions</option>
              {sessions.map(s => <option key={s.id} value={s.id}>{s.session_name || s.session_date}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Role</label>
            <select className="glass-input" value={filters.role} onChange={e => setFilters({...filters, role: e.target.value})}>
              <option value="">All Roles</option>
              <option value="student">Student</option>
              <option value="teacher">Teacher</option>
            </select>
          </div>
          <div>
            <label className="form-label">Status</label>
            <select className="glass-input" value={filters.status} onChange={e => setFilters({...filters, status: e.target.value})}>
              <option value="">All Statuses</option>
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="absent">Absent</option>
            </select>
          </div>
          <div>
            <label className="form-label">From Date</label>
            <input className="glass-input" type="date" value={filters.dateFrom} onChange={e => setFilters({...filters, dateFrom: e.target.value})} />
          </div>
          <div>
            <label className="form-label">To Date</label>
            <input className="glass-input" type="date" value={filters.dateTo} onChange={e => setFilters({...filters, dateTo: e.target.value})} />
          </div>
        </div>
        <button className="btn-primary" style={{ width: 'auto' }} onClick={loadRecords} disabled={loading}>
          {loading ? 'Loading…' : 'Generate Report'}
        </button>
      </div>

      {/* Stats */}
      {records.length > 0 && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '24px' }}>
            {[
              { label: 'Total Records', value: total, color: 'var(--text-primary)' },
              { label: 'Present', value: present, color: 'var(--success)' },
              { label: 'Late', value: late, color: 'var(--warning)' },
              { label: 'Absent', value: absent, color: 'var(--error)' },
            ].map(stat => (
              <div key={stat.label} className="stat-card" style={{ textAlign: 'center' }}>
                <div className="stat-value" style={{ color: stat.color }}>{stat.value}</div>
                <div className="stat-label">{stat.label}</div>
              </div>
            ))}
          </div>

          {/* Export buttons */}
          <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
            <button className="btn-primary" style={{ width: 'auto' }} onClick={exportCSV} disabled={exporting}>
              ↓ Export CSV
            </button>
            <button className="btn-primary" style={{ width: 'auto' }} onClick={exportPDF} disabled={exporting}>
              ↓ Export PDF
            </button>
          </div>

          {/* Table */}
          <div className="glass-card">
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Class</th>
                    <th>Session</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map(r => (
                    <tr key={r.id}>
                      <td style={{ color: 'var(--text-primary)', fontWeight: '500' }}>{r.attendance_profiles?.name}</td>
                      <td style={{ fontSize: '13px' }}>{r.attendance_profiles?.email}</td>
                      <td><span className={`badge ${r.attendance_profiles?.role === 'teacher' ? 'badge-info' : 'badge-success'}`}>{r.attendance_profiles?.role}</span></td>
                      <td>{r.attendance_sessions?.attendance_classes?.name}</td>
                      <td>{r.attendance_sessions?.session_name || r.attendance_sessions?.session_date}</td>
                      <td>{r.attendance_sessions?.session_date}</td>
                      <td>{new Date(r.clock_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                      <td>
                        <span className={`badge ${r.status === 'present' ? 'badge-success' : r.status === 'late' ? 'badge-warning' : 'badge-error'}`}>
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {records.length === 0 && !loading && (
        <div className="glass-card" style={{ textAlign: 'center', padding: '48px' }}>
          <div style={{ fontSize: '40px', marginBottom: '12px' }}>📊</div>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Set filters above and click Generate Report.</p>
        </div>
      )}
    </div>
  )
}
