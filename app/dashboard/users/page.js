'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import Papa from 'papaparse'

export default function UsersPage() {
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'student' })
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadPreview, setUploadPreview] = useState([])
  const [uploadErrors, setUploadErrors] = useState([])
  const [toast, setToast] = useState(null)
  const fileRef = useRef(null)

  useEffect(() => { loadUsers() }, [])

  async function loadUsers() {
    const { data } = await supabase
      .from('attendance_profiles')
      .select('*')
      .order('created_at', { ascending: false })
    setUsers(data || [])
  }

  function openEdit(user) {
    setEditItem(user)
    setForm({ name: user.name, email: user.email, phone: user.phone || '', role: user.role })
    setShowModal(true)
  }

  async function handleSave(e) {
    e.preventDefault()
    setLoading(true)
    await supabase.from('attendance_profiles').update({
      name: form.name,
      phone: form.phone,
      role: form.role,
    }).eq('id', editItem.id)
    showToast('User updated', 'success')
    setShowModal(false)
    setLoading(false)
    loadUsers()
  }

  function handleFileChange(e) {
    const file = e.target.files[0]
    if (!file) return
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const errors = []
        const preview = results.data.map((row, i) => {
          if (!row.name) errors.push(`Row ${i + 2}: missing name`)
          if (!row.email) errors.push(`Row ${i + 2}: missing email`)
          if (!row.role || !['student', 'teacher', 'admin'].includes(row.role))
            errors.push(`Row ${i + 2}: role must be student, teacher, or admin`)
          return { name: row.name?.trim(), email: row.email?.trim(), phone: row.phone?.trim() || '', role: row.role?.trim() || 'student' }
        })
        setUploadPreview(preview)
        setUploadErrors(errors)
      },
    })
  }

  async function handleBulkUpload() {
    if (uploadErrors.length > 0) return
    setUploading(true)

    // Use API route for server-side user creation
    const res = await fetch('/api/users/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ users: uploadPreview }),
    })
    const result = await res.json()

    if (result.error) {
      showToast(result.error, 'error')
    } else {
      showToast(`${result.created} users added successfully`, 'success')
      setShowUploadModal(false)
      setUploadPreview([])
      setUploadErrors([])
      loadUsers()
    }
    setUploading(false)
  }

  function showToast(msg, type) {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 4000)
  }

  const filtered = users.filter(u => {
    const matchSearch = !search || u.name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase())
    const matchRole = !roleFilter || u.role === roleFilter
    return matchSearch && matchRole
  })

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Users</h1>
          <p className="page-subtitle">{users.length} total users</p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn-secondary" onClick={() => { setUploadPreview([]); setUploadErrors([]); setShowUploadModal(true) }}>
            ↑ Bulk Upload CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <input className="glass-input" style={{ maxWidth: '280px' }} placeholder="Search name or email…" value={search} onChange={e => setSearch(e.target.value)} />
        <select className="glass-input" style={{ maxWidth: '160px' }} value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
          <option value="">All Roles</option>
          <option value="student">Student</option>
          <option value="teacher">Teacher</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <div className="glass-card">
        {filtered.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0', fontSize: '14px' }}>No users found.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Role</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(user => (
                  <tr key={user.id}>
                    <td style={{ color: 'var(--text-primary)', fontWeight: '500' }}>{user.name}</td>
                    <td>{user.email}</td>
                    <td>{user.phone || '—'}</td>
                    <td>
                      <span className={`badge ${user.role === 'admin' ? 'badge-warning' : user.role === 'teacher' ? 'badge-info' : 'badge-success'}`}>
                        {user.role}
                      </span>
                    </td>
                    <td>{new Date(user.created_at).toLocaleDateString()}</td>
                    <td>
                      <button className="btn-secondary" onClick={() => openEdit(user)}>Edit</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit modal */}
      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <h2 className="modal-title">Edit User</h2>
            <form onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">Name</label>
                <input className="glass-input" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="glass-input" value={form.email} disabled style={{ opacity: 0.5 }} />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="glass-input" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Role</label>
                <select className="glass-input" value={form.role} onChange={e => setForm({...form, role: e.target.value})}>
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button className="btn-primary" type="submit" disabled={loading}>{loading ? 'Saving…' : 'Save'}</button>
                <button className="btn-secondary" type="button" onClick={() => setShowModal(false)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk upload modal */}
      {showUploadModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowUploadModal(false)}>
          <div className="modal" style={{ maxWidth: '600px' }}>
            <h2 className="modal-title">Bulk Upload Users</h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              Upload a CSV with columns: <strong>name, email, phone, role</strong> (role: student / teacher / admin)
            </p>

            <div style={{ marginBottom: '16px' }}>
              <input type="file" accept=".csv" ref={fileRef} onChange={handleFileChange} style={{ display: 'none' }} />
              <button className="btn-secondary" onClick={() => fileRef.current.click()}>Choose CSV File</button>
            </div>

            {uploadErrors.length > 0 && (
              <div style={{ background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: '10px', padding: '12px', marginBottom: '16px' }}>
                {uploadErrors.map((e, i) => <p key={i} style={{ fontSize: '13px', color: 'var(--error)' }}>{e}</p>)}
              </div>
            )}

            {uploadPreview.length > 0 && uploadErrors.length === 0 && (
              <div style={{ marginBottom: '20px' }}>
                <p style={{ fontSize: '13px', color: 'var(--success)', marginBottom: '12px' }}>✓ {uploadPreview.length} users ready to import</p>
                <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                  <table>
                    <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
                    <tbody>
                      {uploadPreview.slice(0, 10).map((u, i) => (
                        <tr key={i}>
                          <td>{u.name}</td>
                          <td style={{ fontSize: '12px' }}>{u.email}</td>
                          <td><span className="badge badge-info">{u.role}</span></td>
                        </tr>
                      ))}
                      {uploadPreview.length > 10 && <tr><td colSpan={3} style={{ color: 'var(--text-muted)', textAlign: 'center' }}>…and {uploadPreview.length - 10} more</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '12px' }}>
              <button className="btn-primary" onClick={handleBulkUpload} disabled={uploading || uploadPreview.length === 0 || uploadErrors.length > 0}>
                {uploading ? 'Uploading…' : `Upload ${uploadPreview.length} Users`}
              </button>
              <button className="btn-secondary" onClick={() => setShowUploadModal(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  )
}
