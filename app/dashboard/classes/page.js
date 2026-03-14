'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

export default function ClassesPage() {
  const [classes, setClasses] = useState([])
  const [teachers, setTeachers] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [editItem, setEditItem] = useState(null)
  const [form, setForm] = useState({ name: '', description: '', teacher_id: '' })
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => { loadData() }, [])

  async function loadData() {
    const [{ data: cls }, { data: tchr }] = await Promise.all([
      supabase.from('attendance_classes').select('*, attendance_profiles(name)').order('created_at', { ascending: false }),
      supabase.from('attendance_profiles').select('id, name').eq('role', 'teacher'),
    ])
    setClasses(cls || [])
    setTeachers(tchr || [])
  }

  function openCreate() { setEditItem(null); setForm({ name: '', description: '', teacher_id: '' }); setShowModal(true) }
  function openEdit(cls) { setEditItem(cls); setForm({ name: cls.name, description: cls.description || '', teacher_id: cls.teacher_id || '' }); setShowModal(true) }

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    if (editItem) {
      await supabase.from('attendance_classes').update(form).eq('id', editItem.id)
      showToast('Class updated', 'success')
    } else {
      await supabase.from('attendance_classes').insert(form)
      showToast('Class created', 'success')
    }
    setShowModal(false)
    setLoading(false)
    loadData()
  }

  async function toggleActive(cls) {
    await supabase.from('attendance_classes').update({ is_active: !cls.is_active }).eq('id', cls.id)
    loadData()
  }

  function showToast(msg, type) {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Classes</h1>
          <p className="page-subtitle">Manage your classes and assign teachers</p>
        </div>
        <button className="btn-primary" style={{ width: 'auto' }} onClick={openCreate}>+ New Class</button>
      </div>

      <div className="glass-card">
        {classes.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0', fontSize: '14px' }}>No classes yet. Create your first class.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Class Name</th>
                <th>Description</th>
                <th>Teacher</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {classes.map(cls => (
                <tr key={cls.id}>
                  <td style={{ color: 'var(--text-primary)', fontWeight: '500' }}>{cls.name}</td>
                  <td>{cls.description || '—'}</td>
                  <td>{cls.attendance_profiles?.name || '—'}</td>
                  <td>
                    <span className={`badge ${cls.is_active ? 'badge-success' : 'badge-error'}`}>
                      {cls.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className="btn-secondary" onClick={() => openEdit(cls)}>Edit</button>
                      <button className="btn-secondary" onClick={() => toggleActive(cls)}>
                        {cls.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <h2 className="modal-title">{editItem ? 'Edit Class' : 'Create Class'}</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Class Name *</label>
                <input className="glass-input" placeholder="e.g. Mathematics 101" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <input className="glass-input" placeholder="Optional description" value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Assign Teacher</label>
                <select className="glass-input" value={form.teacher_id} onChange={e => setForm({...form, teacher_id: e.target.value})}>
                  <option value="">— None —</option>
                  {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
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

      {toast && <div className={`toast toast-${toast.type}`}>{toast.msg}</div>}
    </div>
  )
}
