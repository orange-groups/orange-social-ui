import { useState } from 'react'
import { PersonalPostCard } from '../../features/posts/components/PersonalPostCard'
import { MOCK_POST_IDS, type PostMockStore } from './mock-fetch'
import '../../features/feed/feed.css'
import '../../features/posts/components/post-interactions.css'

export function PostUiMock({ store, onReset }: { store: PostMockStore; onReset: () => void }) {
  const [hiddenRec, setHiddenRec] = useState(false)
  const mediaPost = store.posts.get(MOCK_POST_IDS.recommendedMedia)
  const textPost = store.posts.get(MOCK_POST_IDS.ownTextOnly)
  const detailPost = store.posts.get(MOCK_POST_IDS.detailDisabledZoom)

  return <div className="dev-mock-stack">
    <div className="dev-mock-intro">
      <div>
        <h2>Tối ưu UI Bài viết & Tương tác</h2>
        <p>
          Dùng trực tiếp component thật (<code>PersonalPostCard</code>, <code>FeedPostActions</code>,{' '}
          <code>PostZoomModal</code>, <code>CommentThread</code>, <code>PostOptions</code>) với dữ liệu mock in-memory — không gọi backend.
        </p>
      </div>
      <button type="button" className="dev-mock-btn" onClick={() => { setHiddenRec(false); onReset() }}>
        Reset dữ liệu mock
      </button>
    </div>

    <section className="dev-mock-scenario">
      <h3>1. Bài viết nhiều ảnh — Tab “Dành cho bạn” (Recommended)</h3>
      <p className="dev-mock-hint">
        Thử: rê/nhấn giữ nút cảm xúc (6 reactions) · nhấn vào chữ hoặc ảnh để mở Zoom Modal · phím ←/→ chuyển ảnh · menu 3 chấm để ẩn đề xuất · mở bình luận để thử Ẩn & Hoàn tác.
      </p>
      {hiddenRec ? (
        <div className="feed-card dev-mock-hidden-banner" role="status">
          <span>Đã ẩn bài viết đề xuất này (mock).</span>
          <button type="button" className="feature-control" onClick={() => setHiddenRec(false)}>
            Hoàn tác
          </button>
        </div>
      ) : mediaPost && (
        <PersonalPostCard
          post={mediaPost}
          linkAuthor
          initialSaved={store.saved.has(mediaPost.id)}
          onHideRecommendation={() => setHiddenRec(true)}
        />
      )}
    </section>

    <section className="dev-mock-scenario">
      <h3>2. Bài viết chỉ có chữ — Bài của bạn (Sửa / Xóa / Bình luận mở sẵn)</h3>
      <p className="dev-mock-hint">
        Thử: mở menu 3 chấm (Chỉnh sửa / Xóa bài) · nhấn vào chữ để mở Zoom Modal dạng chỉ có chữ · menu 3 chấm của bình luận (Ẩn / Sửa / Xóa).
      </p>
      {textPost && (
        <PersonalPostCard
          post={textPost}
          linkAuthor
          initialCommentsOpen
          initialSaved={store.saved.has(textPost.id)}
        />
      )}
    </section>

    <section className="dev-mock-scenario">
      <h3>3. Trang chi tiết bài viết (<code>disableZoom</code>)</h3>
      <p className="dev-mock-hint">
        Thử: nhấn vào chữ hoặc ảnh sẽ không mở thêm modal zoom; trạng thái cảm xúc đang chọn sẵn là Haha.
      </p>
      {detailPost && (
        <PersonalPostCard
          post={detailPost}
          linkAuthor
          disableZoom
          initialSaved={store.saved.has(detailPost.id)}
        />
      )}
    </section>
  </div>
}
