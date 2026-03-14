'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import QRModal from '@/components/QRModal'

export default function SessionsPage() {
  const [sessions, setSessions] = useState([])
  const [classes, setClasses] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [showQR, setShowQR] = useState(null)
  const [form, setForm] = useState({ class_id: '', session_name: '', session_date: '', start_time: '', end_time: '', qr_expires_at: '' })
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState(null)
  const [filter, setFilter] = useState('')

  useEffect(() => { loadData() }, [])

  async function loadData() {
    const [{ data: sess }, { data: cls }] = await Promise.all([
      supabase.from('attendance_sessions')
        .select('*, attendance_classes(name)')
        .order('session_date', { ascending: false }),
      supabase.from('attendance_classes').select('id, name').eq('is_active', true),
    ])
    setSessions(sess || [])
    setClasses(cls || [])
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)

    const token = crypto.randomUUID().replace(/-/g, '')
    const expiresAt = form.qr_expires_at
      ? new Date(`${form.session_date}T${form.qr_expires_at}`).toISOString()
      : new Date(`${form.session_date}T${form.end_time}`).toISOString()

    const { error } = await supabase.from('attendance_sessions').insert({
      ...form,
      qr_token: token,
      qr_expires_at: expiresAt,
      is_active: true,
    })

    if (error) { showToastMsg(error.message, 'error'); setLoading(false); return }
    showToastMsg('Session created', 'success')
    setShowModal(false)
    setLoading(false)
    loadData()
  }

  async function toggleSession(sess) {
    await supabase.from('attendance_sessions').update({ is_active: !sess.is_active }).eq('id', sess.id)
    loadData()
  }

  async function regenerateQR(sess) {
    const token = crypto.randomUUID().replace(/-/g, '')
    await supabase.from('attendance_sessions').update({
      qr_token: token,
      qr_expires_at: new Date(`${sess.session_date}T${sess.end_time}`).toISOString(),
      is_active: true,
    }).eq('id', sess.id)
    showToastMsg('QR regenerated', 'success')
    loadData()
  }

  function showToastMsg(msg, type) {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const filtered = filter
    ? sessions.filter(s => s.attendance_classes?.name?.toLowerCase().includes(filter.toLowerCase()) || s.session_name?.toLowerCase().includes(filter.toLowerCase()))
    : sessions

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Sessions</h1>
          <p className="page-subtitle">Create sessions and generate QR codes</p>
        </div>
        <button className="btn-primary" style={{ width: 'auto' }} onClick={() => setShowModal(true)}>+ New Session</button>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <input className="glass-input" style={{ maxWidth: '320px' }} placeholder="Search sessions…" value={filter} onChange={e => setFilter(e.target.value)} />
      </div>

      <div className="glass-card">
        {filtered.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0', fontSize: '14px' }}>No sessions yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Session</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(sess => {
                  const expired = sess.qr_expires_at && new Date(sess.qr_expires_at) < new Date()
                  return (
                    <tr key={sess.id}>
                      <td style={{ color: 'var(--text-primary)', fontWeight: '500' }}>{sess.attendance_classes?.name}</td>
                      <td>{sess.session_name || '—'}</td>
                      <td>{sess.session_date}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{sess.start_time} – {sess.end_time}</td>
                      <td>
                        <span className={`badge ${sess.is_active && !expired ? 'badge-success' : 'badge-error'}`}>
                          {!sess.is_active ? 'Closed' : expired ? 'Expired' : 'Active'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button className="btn-primary" style={{ width: 'auto', padding: '8px 14px', fontSize: '13px' }} onClick={() => setShowQR(sess)}>
                            Show QR
                          </button>
                          <button className="btn-secondary" onClick={() => regenerateQR(sess)}>New QR</button>
                          <button className="btn-secondary" onClick={() => toggleSession(sess)}>
                            {sess.is_active ? 'Close' : 'Open'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create session modal */}
      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <h2 className="modal-title">Create Session</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Class *</label>
                <select className="glass-input" value={form.class_id} onChange={e => setForm({...form, class_id: e.target.value})} required>
                  <option value="">— Select class —</option>
                  {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Session Name</label>
                <input className="glass-input" placeholder="e.g. Week 3 Lecture" value={form.session_name} onChange={e => setForm({...form, session_name: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Date *</label>
                <input className="glass-input" type="date" value={form.session_date} onChange={e => setForm({...form, session_date: e.target.value})} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Start Time *</label>
                  <input className="glass-input" type="time" value={form.start_time} onChange={e => setForm({...form, start_time: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label className="form-label">End Time *</label>
                  <input className="glass-input" type="time" value={form.end_time} onChange={e => setForm({...form, end_time: e.target.value})} required />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button className="btn-primary" type="submit" disabled={loading}>{loading ? 'Creating…' : 'Create & Generate QR'}</button>
                <button className="btn-secondary" type="button" onClick={() => setShowModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QR Modal */}
      {showQR && (
        <QRModal
          session={showQR}
          siteUrl={siteUrl}
          onClose={() => setShowQR(null)}
        />
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  )
}
