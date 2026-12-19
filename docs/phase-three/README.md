# Orange Social — Ghi chú báo cáo đợt 3

**Ngày kiểm tra:** 16/12/2026 · **Nhánh FE và BE:** `feature/phase-three-posts`

> Đây là báo cáo tại thời điểm đợt 3. Trên `feature/phase-three-integration`,
> bài đã lưu dùng `/saved` theo tài khoản, chat dùng kết nối realtime và media
> dùng tải trực tiếp có chữ ký. Khi sửa bài hoặc bình luận phải gửi `revision`.
> Để trả lời, gửi `replyToId` và lấy phản hồi qua `/:commentId/replies`.
> Kiểm thử PostgreSQL dùng `FULL_TEST_PG_URL`. Hợp đồng hiện tại nằm trong
> `docs/FULL_FEATURE_CONTRACTS.md` và `docs/DIRECT_UPLOAD_CONTRACT.md` bên BE.

## 1. Mục tiêu và kết quả

Trước đợt này mọi bài mới đều công khai. Người dùng có thể thả tim và gửi
bình luận gốc nhưng chưa thể chỉnh sửa, trả lời hay xóa. Đợt 3 hoàn thiện
vòng đời bài viết từ lúc chọn người xem, đăng và chia sẻ đến khi sửa hoặc xóa.
Quyền truy cập do backend xác định lại theo tài khoản đang đăng nhập.

| Tình huống | Hành vi đã triển khai |
| --- | --- |
| Đăng và quản lý bài | Chọn Công khai, Bạn bè hoặc Chỉ mình tôi. Tác giả dùng menu `…` trên hồ sơ hoặc trang chi tiết để sửa nội dung/quyền xem hay xác nhận xóa. Sửa giữ nguyên tệp. |
| Cảm xúc | Chọn Thích hoặc Yêu thích. Chọn lại để gỡ, đổi loại không tăng tổng. Hiển thị kết quả sau khi API thành công. |
| Bình luận | Trả lời một cấp, phân trang từng nhánh, sửa/xóa nội dung của mình. Lỗi gửi giữ bản nháp. Xóa bình luận gốc vẫn giữ phản hồi của người khác. |
| Chia sẻ | Chia sẻ URL `/posts/:postId` qua trình đơn hệ thống, sao chép hoặc chọn liên kết thủ công. Không gửi nội dung bài. Ẩn nút với Chỉ mình tôi. |
| Xem ảnh | Mở ảnh từ bảng tin, hồ sơ, chi tiết và Đã lưu. Chuyển ảnh bằng nút, phím ←/→ hoặc vuốt; đóng bằng Esc hoặc nút đóng. Video có điều khiển riêng. |
| Đã lưu | Chỉ giữ ID trong phiên. Khi vào trang, nạp lại theo lô tối đa 50 ID, bỏ bài đã xóa hoặc không còn quyền xem. Lỗi tải có nút thử lại. |

## 2. Thiết kế và hợp đồng API

React + TypeScript gọi `apiRequest` dùng chung. Controller NestJS nhận actor từ
JWT và kiểm tra DTO. Service xử lý nghiệp vụ, Drizzle thực hiện truy vấn
PostgreSQL. Dùng lại các bảng `posts`, `post_media`, `post_reactions`,
`comments`, `friendships`, `notifications`. Đợt này không cần migration.

| Phương thức và đường dẫn | Dữ liệu và quy tắc |
| --- | --- |
| `POST /posts` | `content?`, `files?`, `privacy?`. Mặc định `public` cho client cũ. Tối đa 5.000 ký tự, phải có chữ hoặc tệp. |
| `PATCH /posts/:postId` | Chỉ gửi trường thay đổi: `content` và/hoặc `privacy`. Nếu sửa làm bài rỗng, trả 400 và rollback. |
| `DELETE /posts/:postId` | Đặt `deletedAt` theo ID và tác giả. Gửi lại vẫn thành công, không đổi thời điểm xóa. |
| `GET /posts/:postId`, `POST /posts/lookup` | Dùng chung điều kiện xem. Lookup nhận `{ ids }`, loại trùng và giữ thứ tự. |
| `PUT`, `DELETE /posts/:postId/reaction` | `PUT` nhận `{ type: "like" \| "love" }`, không gửi `type` vẫn là `love`. Trả cảm xúc hiện tại và tổng. |
| `GET`, `POST /posts/:postId/comments` | `GET` nhận `cursor`, `limit` và `parentId` tùy chọn. `POST` nhận `requestId` UUIDv4, `content` 1–1.000 ký tự và `parentId` nếu trả lời. |
| `PATCH`, `DELETE /posts/:postId/comments/:commentId` | Sửa nội dung hoặc xóa mềm theo người viết. Không cho chuyển bình luận sang bài hoặc nhánh khác. |

**Phân quyền.** Công khai vẫn cần đăng nhập. Bài Bạn bè chỉ cho tác giả
và bạn bè xem; Chỉ mình tôi dành cho tác giả. Hồ sơ công khai chỉ liệt kê
bài công khai. Người nhận liên kết phải có quyền xem như khi mở bài trực tiếp.
Thiếu đăng nhập trả 401; tài nguyên không tồn tại hoặc không được phép truy
cập trả 404. `permissions.canEdit` và `canDelete` dùng để hiển thị nút.

**Nhất quán dữ liệu.** Mutation bình luận và cảm xúc khóa dòng bài viết trong
transaction. Khóa chính `(post_id, user_id)` giữ một cảm xúc cho mỗi người.
`requestId` giúp gửi lại bình luận sau lỗi mạng mà không tăng đếm hai lần.
Tổng bình luận gồm cả phản hồi chưa xóa. Bình luận gốc đã xóa chỉ còn nhãn
thay thế khi còn phản hồi. Phân trang mới nhất trước theo `(createdAt, id)`.

## 3. Ảnh minh họa

Ảnh từ Chrome local với tài khoản thử và ảnh mẫu trong dự án. Nhấn vào tên
ảnh để lấy tệp WebP cho báo cáo.

| [Hình 1. Sửa nội dung và người xem](edit-post.webp) | [Hình 2. Phản hồi đã chỉnh sửa](comments.webp) |
| --- | --- |
| ![Hộp thoại sửa bài, đối tượng Bạn bè](edit-post.webp) | ![Bình luận và phản hồi trên điện thoại](comments.webp) |
| [Hình 3. Xem ảnh toàn màn hình](viewer.webp) | [Hình 4. Chi tiết bài viết, tiếng Anh, nền tối](detail-en-dark.webp) |
| ![Ảnh thứ hai trong bộ ba ảnh](viewer.webp) | ![Bài viết có nhiều ảnh, cảm xúc và chia sẻ](detail-en-dark.webp) |

## 4. Kịch bản demo

1. Dùng hai tài khoản A, B đã kết bạn và một tài khoản C chưa kết bạn.
   A đăng bài Bạn bè có nhiều ảnh. B mở từ bảng tin, xem ảnh và sao chép
   liên kết. C mở liên kết sau khi đăng nhập: bài không khả dụng.
2. B bấm Thích → Yêu thích → gỡ. Với bài ban đầu chưa có cảm xúc, tổng
   lần lượt là 1 → 1 → 0.
3. B bình luận, A trả lời. B sửa rồi xóa bình luận gốc. Nội dung gốc biến
   mất, trả lời của A vẫn còn. A xóa trả lời cuối, tổng trở về 0.
4. B lưu bài, đi sang trang khác. A đổi bài thành Chỉ mình tôi. B mở lại
   Đã lưu trong cùng phiên và mở liên kết cũ: không còn thấy bài.
5. A thử hủy thao tác xóa, sau đó xác nhận xóa. Kiểm tra hồ sơ và đường dẫn
   chi tiết. Có thể lặp lại demo ở giao diện tiếng Anh và nền tối.

## 5. Bằng chứng kiểm thử

| Phạm vi | Kết quả tại thời điểm ghi chú |
| --- | --- |
| FE | `npm run lint`, `npm run check:locales`, `npm run build -- --logLevel error` đạt. Kiểm tra 7 nhóm bản dịch VI/EN và 67 biến màu ở hai theme. |
| BE | `npm run build` đạt. `npm test -- --runInBand`: 72/72. Bản checkout từ commit `eeddce7` chạy `npm run test:e2e -- --runInBand` với PostgreSQL tạm: 133/133, 14 suite. |
| PostgreSQL | 4 ca trong `test/post-interactions-pg.e2e-spec.ts`: phân quyền, rollback, xóa lặp; cảm xúc đồng thời; tra cứu lại bài đã lưu; trả lời, phân trang, chống gửi trùng và xóa gốc. Suite yêu cầu `POST_TEST_PG_SOCKET`, xem `docs/modules/post-interactions.md` bên BE. |
| Trình duyệt | Chrome qua Playwright ở 320, 390 và 1366px. React gọi NestJS local với JWT thử, dữ liệu trên PostgreSQL tạm. Kiểm tra tạo/sửa/xóa, Thích/Yêu thích, giữ nháp khi lỗi, tải 12 trả lời qua 2 trang, thử lại, sao chép, xem ảnh, Đã lưu và thu hồi quyền. |
| Lint và Git | ESLint đạt trên các tệp BE đợt 3. `npm run lint -- --no-fix` toàn workspace BE còn 4 lỗi có sẵn trong `chat.gateway.ts`, `chat.module.ts` và `feed.controller.ts`. `git diff --check` đạt ở cả hai repo. |

**Điều kiện và giới hạn.** Kiểm thử trình duyệt cấp phiên thử qua `/auth/refresh`,
dùng dữ liệu cục bộ và mô phỏng clipboard, lỗi mạng, Stories và dịch vụ ảnh.
Chưa xác minh trình đơn chia sẻ trên thiết bị thật hoặc upload Cloudinary thật.
Quyền riêng tư áp dụng ở API bài viết; đổi quyền/xóa mềm không thu hồi URL
media Cloudinary đã phát. Không tự cập nhật bản đã mở trên máy người khác.
Đã lưu mất khi tải lại/đăng xuất. Chia sẻ là gửi liên kết, chưa đăng lại lên
tường. Chat vẫn là giao diện thử của đợt 2.

## 6. Mốc Git để đối chiếu khi viết báo cáo

| Hạng mục | Backend | Frontend |
| --- | --- | --- |
| Quản lý bài và quyền xem | `bc376ba` | `83610bf` |
| Cảm xúc và chia sẻ | `a2fbdbf` | `e2aa78a` |
| Bình luận và kiểm thử DB | `cd2a566`, `da7ec5d` | `ec82046` |
| Xem ảnh | — | `5cca1e8` |
| Kiểm tra quyền Đã lưu | `eeddce7` | `6d356a1` |
| Tinh chỉnh mobile, số ít/số nhiều | — | `77ae174` |
