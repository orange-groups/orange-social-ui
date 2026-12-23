# Orange Social · Kịch bản báo cáo 5 phút

[Bản PDF để trình chiếu](Bao-cao-Orange-Social.pdf) · [Bản Word để chỉnh sửa](Bao-cao-Orange-Social.docx)

**Bản kiểm tra ngày 22/12/2026:** frontend `feature/chat-ui` và backend `refactor/remove-stories` trên máy cục bộ. Ảnh trong báo cáo chụp bằng Chrome với dữ liệu mẫu. Khi dùng tên miền thật, thử lại `/home` trong cửa sổ chưa đăng nhập.

## Trước khi trình bày

- Mở hai hồ sơ trình duyệt riêng cho A và B đã kết bạn, cùng một cửa sổ khách. Hai tab thông thường dùng chung cookie nên không phù hợp để đóng hai vai.
- Chuẩn bị trên 10 bài công khai để thấy lần tự tải tiếp, trong đó có một bài kèm ảnh. Kiểm tra trước một liên kết bài viết và trạng thái **Đã kết nối** trong Tin nhắn.
- Nếu mạng chậm, dùng bài chữ cho phần đăng mới và ảnh có sẵn cho phần xem. Các trang 1–4 trong PDF có ảnh minh họa. Trang 5 là kịch bản cầm tay.

**Mở đầu:** “Em sẽ dùng cùng một liên kết bài viết để minh họa ba góc nhìn: khách, bạn bè và tác giả. Khi tác giả thay đổi quyền xem, hệ thống phải áp dụng quyền mới kể cả với người đã lưu bài.”

| Mốc | Thao tác | Kết quả cần chỉ ra |
| --- | --- | --- |
| 0:00–0:40 | Khách cuộn `/home`, mở ảnh rồi nhấn Esc. Bấm tên tác giả, mở bài công khai và chọn **Bình luận**. | Trang tự tải thêm. Khách xem được ảnh đầy đủ, hồ sơ và bài công khai. Bình luận yêu cầu đăng nhập. |
| 0:40–1:25 | A chọn tab **Bạn bè**, đăng “Hẹn mọi người ở Ba Vì vào cuối tuần tới nhé!” với quyền **Bạn bè**. Bấm thời gian đăng để lấy link. | Giao diện chuyển sang **Dành cho bạn** và hiện bài mới một lần. Khách mở link không xem được, B xem được. |
| 1:25–2:25 | B lưu bài, chọn **Thích** rồi **Yêu thích**, hỏi “Mấy giờ mình đi vậy?”. A mở lại bài từ thông báo hoặc link và trả lời. | Một người đổi cảm xúc vẫn chỉ tính một lần. Một bình luận và một phản hồi được tính là hai. |
| 2:25–3:20 | A mở chat nhanh bên phải bảng tin, nhắn B “7 giờ mình gặp ở cổng trường nhé!”. B mở hội thoại trong `/chat`. | B nhận tin ngay. Đưa cửa sổ B ra trước để A thấy **Đã đọc**. A bấm nút mở rộng để xem cùng hội thoại trên trang Tin nhắn. |
| 3:20–4:25 | A mở `…` trên bài, sửa thành **Chỉ mình tôi**. B mở lại `/saved` rồi truy cập lại link cũ. | A vẫn đọc được. B chỉ thấy mục không khả dụng trong Đã lưu; link cũ không trả nội dung. |
| 4:25–5:00 | Tóm tắt kiến trúc và kết quả kiểm tra. | React hiển thị, NestJS quyết định quyền, PostgreSQL lưu dữ liệu. Socket.IO báo thay đổi, REST lấy lại lịch sử khi kết nối trở lại. |

**Kết:** “Liên kết chỉ xác định bài nào cần mở. Máy chủ quyết định người đang mở có được đọc bài đó ở thời điểm hiện tại hay không.”

## Các chức năng có thể mở thêm

| Khu vực | Chức năng |
| --- | --- |
| Tài khoản và hồ sơ | Đăng ký, xác minh email bằng mã 6 số, đăng nhập, khôi phục phiên sau F5, đổi và đặt lại mật khẩu, chỉnh hồ sơ, ảnh đại diện và ảnh bìa. |
| Bạn bè và thông báo | Tìm theo tên hoặc tên người dùng, gửi và xử lý lời mời, hủy kết bạn, xem số chưa đọc và đánh dấu đã đọc. |
| Bảng tin và bài viết | Công khai theo thời gian; Bạn bè và Dành cho bạn có phân trang riêng. Đăng, sửa, xóa, sắp xếp ảnh/video, chia sẻ link, ẩn đề xuất và hoàn tác. |
| Tương tác và lưu bài | Đổi hoặc gỡ cảm xúc, trả lời, sửa và xóa bình luận theo quyền. Tìm và lọc bài đã lưu theo tài khoản. |
| Nhắn tin | Chat 1–1 giữa bạn bè, tìm tên không dấu, lưu nháp trong phiên, gửi emoji và lượt thích, xem trạng thái đang nhập và đã đọc. Mở chat nhanh ở góc phải bảng tin hoặc chuyển sang `/chat`. |
| Giao diện | Điện thoại và máy tính, tiếng Việt/Anh, giao diện sáng/tối. |

## Câu hỏi thường gặp

- **Dành cho bạn có dùng AI không?** Đây là thuật toán tính điểm theo quy tắc. Máy chủ lọc tối đa 1.000 bài hợp lệ, ưu tiên bạn bè và tương tác, trừ điểm theo tuổi bài, rồi xen kẽ tác giả nếu có thể. Phiên xếp hạng kéo dài 30 phút. Mỗi trang vẫn kiểm tra lại quyền xem.
- **Vì sao bài vừa đăng ở đầu rồi có thể đổi vị trí sau khi làm mới?** Khi máy chủ xác nhận, giao diện chèn bài vào đầu danh sách của tác giả và bỏ trùng theo ID. Làm mới tạo phiên xếp hạng mới.
- **Lỗi mạng khi cuộn thì sao?** Giao diện giữ các bài đã đọc, dừng tự tải và cho thử lại. Nếu phiên đề xuất hết hạn, người dùng làm mới để bắt đầu phiên mới.
- **Vì sao F5 vẫn giữ đăng nhập?** Access token chỉ nằm trong bộ nhớ. Khi tải lại, trình duyệt gửi cookie HttpOnly đến `/auth/refresh` để khôi phục phiên. Các trang công khai có thể tải song song.
- **Vì sao không tạo hai tin nhắn khi thử gửi lại?** Cùng lần gửi dùng lại `requestId`; máy chủ nhận biết yêu cầu lặp. `sequence` xác định thứ tự tin trong từng hội thoại.
- **Xác minh email thế nào?** Đăng ký xong, ứng dụng gửi mã qua Resend. Có thể xác minh sau từ Trang cá nhân. Mã hết hạn sau 10 phút hoặc 5 lần nhập sai. Gửi lại sau ít nhất 60 giây, tối đa 5 lượt mỗi giờ. Sau khi nhập đúng, F5 vẫn thấy “Email đã xác minh”.
- **Phạm vi còn lại?** Chat hiện là 1–1. Kiểm tra cục bộ dùng dịch vụ email và kho media mô phỏng; chưa xác nhận việc tải lên Cloudinary hoặc nhận email trong hộp thư thật trong buổi chạy này.

## Bằng chứng kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| Frontend: `node --test test/*.test.mjs` | 38 đạt, gồm xác minh email, đăng bài trong lúc tải, cuộn bảng tin, trạng thái đang nhập và gửi lại tin nhắn. |
| Backend: `npm test -- --runInBand` | 88 kiểm thử đơn vị đạt. |
| Backend: `npm run test:e2e -- --runInBand` với `FULL_TEST_PG_URL` và `G1_TEST_PG_URL` | 236 kiểm thử đầu cuối đạt trên PostgreSQL cô lập. |
| Chrome với frontend đã build, NestJS và PostgreSQL | Thử lỗi 503 khi cuộn: giữ 10 bài, thử lại thành 14. Kiểm tra hai chế độ bảng tin, album 1–5 tệp, xem ảnh toàn màn hình, chat nhanh và chat hai tài khoản. |

Tổng **362 kiểm thử tự động**; kiểm tra trình duyệt được ghi riêng. Tham khảo `docs/modules/auth.md`, `docs/FULL_FEATURE_CONTRACTS.md` và `docs/DIRECT_UPLOAD_CONTRACT.md` trong kho backend để đối chiếu API.
