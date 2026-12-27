import { useChatDevices } from '../hooks/useChatDevices'

export function ChatDevices({ userId }: { userId: string }) {
  const { list, busy, failed, act, now, retry } = useChatDevices(userId)
  const pending = list?.requests.filter(r => Date.parse(r.expiresAt) > now) ?? []
  return <section className="social-card settings-card" aria-busy={busy}>
    <header className="settings-card-header">
      <h2>Thiết bị nhắn tin · Thử nghiệm</h2>
      <p>Chỉ đăng ký trên máy riêng. Bước này chưa bật mã hóa đầu cuối cho tin nhắn.</p>
    </header>
    {failed && <p role="alert">Không thể xác nhận thao tác. Kiểm tra phiên và khóa trên trình duyệt này. <button className="profile-btn" onClick={retry}>Tải lại</button></p>}
    {!list && !failed && <p role="status">Đang tải thiết bị…</p>}
    {list && !list.current && !pending.length && <button className="profile-btn" disabled={busy} onClick={() => void act('prove')}>
      {list.devices.length ? 'Xác nhận thiết bị này' : 'Đăng ký thiết bị đầu tiên'}
    </button>}
    {pending.map(r => <div key={r.id}>
      <p>{r.own ? 'Mở Cài đặt → Bảo mật trên máy đã duyệt.' : 'Chỉ cho phép nếu mã trên máy mới trùng khớp.'}</p>
      <strong>{r.label} · {r.id.slice(0, 8)} · {Math.ceil((Date.parse(r.expiresAt) - now) / 1000)} giây</strong>
      <div className="profile-form-actions">
        {r.own ? <button className="profile-btn" disabled={busy} onClick={() => void act('cancel', r)}>Hủy</button> : <>
          <button className="profile-btn" disabled={busy} onClick={() => void act('reject', r)}>Từ chối</button>
          <button className="feed-primary" disabled={busy} onClick={() => void act('approve', r)}>Cho phép</button>
        </>}
      </div>
    </div>)}
    {list?.devices.map(d => <div key={d.id} className="settings-card-row">
      <span>{d.label} · {d.id.slice(0, 8)} {d.id === list.current && '· Máy này'}</span>
      {list.current && d.id !== list.current && <button className="profile-btn" disabled={busy} onClick={() => {
        if (window.confirm(`Thu hồi và đăng xuất ${d.label} (${d.id.slice(0, 8)})?`)) void act('revoke', d)
      }}>Thu hồi</button>}
    </div>)}
  </section>
}
