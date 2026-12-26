import { useEffect, useState } from 'react'
import { NotFoundPage } from '../../auth'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { API_BASE_URL } from '../../../lib/api-client'
import { PATHS } from '../api/latency.api'
import { summarize, useLatency } from '../hooks/useLatency'
import './latency.css'

// Link discovery only. Both probes are public and require no account privileges.
const LINK_DIGEST = 'dd37b97a527ecfc35d2b0c92da5225419cfb73e175a8d9268d55b8d45b287a90'

export default function LatencyPage({ fragment }: { fragment: string }) {
  const [valid, setValid] = useState<boolean | null>(null)
  useEffect(() => {
    if (!fragment || !crypto.subtle) return
    void crypto.subtle.digest('SHA-256', new TextEncoder().encode(fragment)).then(buffer => {
      const hash = Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('')
      setValid(hash === LINK_DIGEST)
    }).catch(() => setValid(false))
  }, [fragment])
  if (!fragment || !crypto.subtle) return <NotFoundPage />
  if (valid === null) return null
  return valid ? <Dashboard /> : <NotFoundPage />
}

function ms(value?: number) {
  return value === undefined ? '—' : `${value.toFixed(1)} ms`
}

function Dashboard() {
  usePageTitle('Độ trễ API · Orange')
  const { samples, status, isRunning, start, stop } = useLatency()
  const [rounds, setRounds] = useState(1)
  const csv = ['round,endpoint,ms,error', ...samples.map(({ round, path, result }) =>
    `${round},${path},${result.ms?.toFixed(2) ?? ''},${result.error ?? ''}`)].join('\r\n')

  return <main className="latency" lang="vi">
    <strong>Orange / Công cụ kiểm thử</strong>
    <h1>Độ trễ API</h1>
    <code>{API_BASE_URL}</code>
    <p>Đo từ khi trình duyệt gửi yêu cầu đến khi đọc xong JSON, gồm cả thời gian truyền hai chiều.
      Hai API chạy lần lượt. Chênh lệch còn phụ thuộc vào xử lý nghiệp vụ và dung lượng phản hồi.</p>
    <div className="latency-controls">
      <select aria-label="Số lượt mỗi API" disabled={isRunning} value={rounds} onChange={e => setRounds(Number(e.target.value))}>
        <option value="1">1 lượt mỗi API</option>
        <option value="5">5 lượt mỗi API</option>
        <option value="30">5 lượt khởi động + 30 lượt đo mỗi API</option>
      </select>
      {isRunning ? <button onClick={stop}>Dừng đo</button> : <button onClick={() => void start(rounds)}>Bắt đầu đo</button>}
      {!!samples.length && <a download="orange-latency.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`}>Tải CSV</a>}
    </div>
    <p role="status">{status}</p>
    <div className="latency-cards">
      {PATHS.map(path => {
        const { mean, min, max, p95, count, errors } = summarize(samples.filter(s => s.path === path))
        return <section key={path}>
          <h2>{path === '/health' ? 'Không truy vấn DB' : 'Đọc bảng tin từ PostgreSQL'}</h2>
          <code>GET {path}</code>
          <p>Trung bình <b>{ms(mean)}</b></p>
          <dl>
            <div><dt>Thấp nhất</dt><dd>{ms(min)}</dd></div>
            <div><dt>P95</dt><dd>{ms(p95)}</dd></div>
            <div><dt>Cao nhất</dt><dd>{ms(max)}</dd></div>
          </dl>
          {count} thành công · {errors} lỗi
        </section>
      })}
    </div>
    <p>Thống kê chỉ tính lượt đo thành công. Lượt khởi động và lỗi không tính vào trung bình hoặc P95.</p>
    {!!samples.length && <table>
      <caption>Chi tiết từng yêu cầu</caption>
      <thead><tr><th>Lượt</th><th>API</th><th>Kết quả</th></tr></thead>
      <tbody>{samples.map(({ round, path, result }) => <tr key={`${round}${path}`}>
        <td>{round}</td><td>{path}</td><td>{result.error ?? ms(result.ms)}</td>
      </tr>)}</tbody>
    </table>}
  </main>
}
