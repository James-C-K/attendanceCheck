'use client'
import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'

export default function QRModal({ session, siteUrl, onClose }) {
  const canvasRef = useRef(null)
  const url = `${siteUrl}/clock-in/${session.qr_token}`

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, url, {
        width: 260,
        margin: 2,
        color: { dark: '#1a1a2e', light: '#ffffff' },
      })
    }
  }, [url])

  function downloadQR() {
    const canvas = canvasRef.current
    const link = document.createElement('a')
    link.download = `qr-${session.session_name || session.session_date}.png`
    link.href = canvas.toDataURL()
    link.click()
  }

  function copyLink() {
    navigator.clipboard.writeText(url)
  }

  const expired = session.qr_expires_at && new Date(session.qr_expires_at) < new Date()

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ textAlign: 'center' }}>
        <h2 className="modal-title" style={{ textAlign: 'left' }}>Session QR Code</h2>

        <div style={{ marginBottom: '16px' }}>
          <div style={{ fontSize: '13px', color: 'var(--accent-light)', fontWeight: '600' }}>
            {session.attendance_classes?.name || 'Class'}
          </div>
          <div style={{ fontSize: '16px', fontWeight: '700', color: 'var(--text-primary)', marginTop: '4px' }}>
            {session.session_name || session.session_date}
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            {session.start_time} – {session.end_time}
          </div>
          {expired && (
            <span className="badge badge-error" style={{ marginTop: '8px' }}>QR Expired</span>
          )}
        </div>

        <div style={{
          display: 'inline-block',
          padding: '16px',
          background: '#fff',
          borderRadius: '16px',
          marginBottom: '20px',
          boxShadow: '0 8px 32px rgba(124,106,245,0.2)',
        }}>
          <canvas ref={canvasRef} />
        </div>

        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '20px', wordBreak: 'break-all', padding: '8px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: '8px' }}>
          {url}
        </div>

        <div style={{ display: 'flex', gap: '10px', flexDirection: 'column' }}>
          <button className="btn-primary" onClick={downloadQR}>Download QR Image</button>
          <button className="btn-secondary" onClick={copyLink}>Copy Link</button>
          <button className="btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
