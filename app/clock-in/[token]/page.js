'use client'
import { useState, useEffect, use } from 'react'
import { supabase } from '@/lib/supabase'

export default function ClockInPage({ params }) {
  const { token } = use(params)
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [step, setStep] = useState('loading') // loading | invalid | register | confirm | done | already
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: 'student' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [clockedIn, setClockedIn] = useState(null)

  useEffect(() => {
    async function init() {
      // Validate QR token
      const { data: sess } = await supabase
        .from('attendance_sessions')
        .select('*, attendance_classes(name)')
        .eq('qr_token', token)
        .eq('is_active', true)
        .single()

      if (!sess) { setStep('invalid'); return }

      // Check if expired
      if (sess.qr_expires_at && new Date(sess.qr_expires_at) < new Date()) {
        setStep('invalid'); return
      }

      setSession(sess)

      // Check if user is already logged in
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (authUser) {
        setUser(authUser)
        // Check if already clocked in
        const { data: existing } = await supabase
          .from('attendance_records')
          .select('*')
          .eq('session_id', sess.id)
          .eq('user_id', authUser.id)
          .single()
        if (existing) { setClockedIn(existing); setStep('already'); return }
        setStep('confirm')
      } else {
        setStep('register')
      }
    }
    init()
  }, [token])

  async function handleRegisterOrLogin(e) {
    e.preventDefault()
    setLoading(true)
    setError('')

    // Try login first
    const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({
      email: form.email,
      password: form.password,
    })

    if (loginErr) {
      // Try signup
      const { data: signupData, error: signupErr } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          data: { name: form.name, role: form.role, phone: form.phone },
        },
      })
      if (signupErr) { setError(signupErr.message); setLoading(false); return }

      // Update profile
      if (signupData.user) {
        await supabase.from('attendance_profiles').upsert({
          id: signupData.user.id,
          name: form.name,
          phone: form.phone,
          email: form.email,
          role: form.role,
        })
        setUser(signupData.user)
      }
    } else {
      // Update profile info if changed
      await supabase.from('attendance_profiles').upsert({
        id: loginData.user.id,
        name: form.name || loginData.user.user_metadata?.name,
        phone: form.phone,
        email: form.email,
        role: form.role,
      })
      setUser(loginData.user)
    }

    setLoading(false)
    setStep('confirm')
  }

  async function handleClockIn() {
    setLoading(true)
    setError('')

    const { data: { user: authUser } } = await supabase.auth.getUser()
    if (!authUser) { setError('Not authenticated'); setLoading(false); return }

    // Determine status: late if current time > start_time
    const now = new Date()
    const sessionDate = session.session_date
    const [startH, startM] = session.start_time.split(':')
    const startTime = new Date(sessionDate)
    startTime.setHours(parseInt(startH), parseInt(startM), 0)

    const status = now > startTime ? 'late' : 'present'

    const { data, error: insertErr } = await supabase
      .from('attendance_records')
      .insert({ session_id: session.id, user_id: authUser.id, status })
      .select()
      .single()

    if (insertErr) { setError(insertErr.message); setLoading(false); return }

    setClockedIn(data)
    setStep('done')
    setLoading(false)
  }

  if (step === 'loading') return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <p style={{ color: 'var(--text-secondary)' }}>Loading…</p>
    </div>
  )

  if (step === 'invalid') return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
      <div className="glass-card" style={{ textAlign: 'center', maxWidth: '360px' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚠️</div>
        <h2 style={{ color: 'var(--text-primary)', fontSize: '20px', fontWeight: '700' }}>Invalid or Expired QR</h2>
        <p style={{ color: 'var(--text-secondary)', marginTop: '8px', fontSize: '14px' }}>This QR code is no longer valid. Ask your teacher to show the current session QR.</p>
      </div>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
      <div style={{ width: '100%', maxWidth: '400px' }}>

        {/* Session info */}
        {session && (
          <div className="glass-card" style={{ marginBottom: '20px', textAlign: 'center' }}>
            <div style={{ fontSize: '13px', color: 'var(--accent-light)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              {session.attendance_classes?.name}
            </div>
            <div style={{ fontSize: '20px', fontWeight: '700', color: 'var(--text-primary)', marginTop: '6px' }}>
              {session.session_name || `Session — ${session.session_date}`}
            </div>
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '6px' }}>
              {session.start_time} – {session.end_time}
            </div>
          </div>
        )}

        {/* Register / Login */}
        {step === 'register' && (
          <div className="glass-card">
            <h2 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '20px' }}>Sign in to Clock In</h2>
            <form onSubmit={handleRegisterOrLogin}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input className="glass-input" placeholder="Your full name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="glass-input" type="email" placeholder="your@email.com" value={form.email} onChange={e => setForm({...form, email: e.target.value})} required />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="glass-input" type="tel" placeholder="+1 234 567 8900" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">I am a</label>
                <select className="glass-input" value={form.role} onChange={e => setForm({...form, role: e.target.value})}>
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input className="glass-input" type="password" placeholder="Create or enter existing password" value={form.password} onChange={e => setForm({...form, password: e.target.value})} required minLength={6} />
              </div>
              {error && <p style={{ color: 'var(--error)', fontSize: '13px', marginBottom: '16px' }}>{error}</p>}
              <button className="btn-primary" type="submit" disabled={loading}>
                {loading ? 'Please wait…' : 'Continue'}
              </button>
            </form>
          </div>
        )}

        {/* Confirm clock-in */}
        {step === 'confirm' && (
          <div className="glass-card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>👋</div>
            <h2 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '8px' }}>Ready to Clock In?</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '28px' }}>
              Tap the button to record your attendance for this session.
            </p>
            {error && <p style={{ color: 'var(--error)', fontSize: '13px', marginBottom: '16px' }}>{error}</p>}
            <button className="btn-primary" onClick={handleClockIn} disabled={loading}>
              {loading ? 'Recording…' : '✓ Clock In Now'}
            </button>
          </div>
        )}

        {/* Success */}
        {step === 'done' && (
          <div className="glass-card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '56px', marginBottom: '16px' }}>✅</div>
            <h2 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '8px', color: 'var(--success)' }}>Clocked In!</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
              Your attendance has been recorded.
            </p>
            <div style={{ marginTop: '20px', padding: '14px', background: 'rgba(74,222,128,0.08)', borderRadius: '10px', border: '1px solid rgba(74,222,128,0.2)' }}>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Recorded at</div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: 'var(--text-primary)', marginTop: '4px' }}>
                {new Date(clockedIn?.clock_in_time).toLocaleTimeString()}
              </div>
              <div style={{ marginTop: '8px' }}>
                <span className={`badge ${clockedIn?.status === 'present' ? 'badge-success' : 'badge-warning'}`}>
                  {clockedIn?.status === 'present' ? 'On Time' : 'Late'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Already clocked in */}
        {step === 'already' && (
          <div className="glass-card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>✓</div>
            <h2 style={{ fontSize: '20px', fontWeight: '700', marginBottom: '8px' }}>Already Clocked In</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
              You already recorded attendance for this session.
            </p>
            <div style={{ marginTop: '16px' }}>
              <span className={`badge ${clockedIn?.status === 'present' ? 'badge-success' : 'badge-warning'}`}>
                {clockedIn?.status === 'present' ? 'On Time' : 'Late'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
