# Orange — kế hoạch UI/UX

Mục tiêu: mở `/home` là thấy nội dung, có thể mở trò chuyện ngay trên bảng tin hoặc chuyển sang trang tin nhắn. Giữ màu cam, nền kem, chữ Be Vietnam Pro và các biến màu sáng/tối hiện có. Phạm vi: giao diện bản local, tiếng Việt và tiếng Anh.

## Đợt 1 · Bảng tin và nhắn tin nhanh — đã triển khai local

| Phần | Thay đổi | Tiêu chí nghiệm thu |
| --- | --- | --- |
| Khung ứng dụng | Căn thẳng header, ba cột desktop, thanh điều hướng dưới trên điện thoại; truy cập được đăng xuất. | Một hàng điều hướng, không tràn ngang từ 320px. Chat vẫn mở được khi ẩn cột phải. |
| Nhắn tin | Danh sách bạn bè có tìm kiếm, cửa sổ nổi, thu nhỏ, đóng, chuyển người, nháp riêng. | Nhập bằng Enter, xuống dòng bằng Shift+Enter. Bản thử có nhãn rõ, không gọi API chat, không lưu bền, không giả lập đã nhận/online. |
| A · Soạn bài | Một hàng avatar, ô mở trình soạn, nút ảnh; mở hộp thoại để nhập, xem trước và bỏ tệp. | Giữ kiểm tra ảnh/video, trạng thái gửi/lỗi và API đăng bài; hỗ trợ bàn phím. |
| B · Bài viết | Phân cấp tác giả, thời gian, nội dung, ảnh và tương tác. | Một ảnh chiếm trọn chiều rộng khả dụng; nhiều ảnh cân đối; bình luận và cảm xúc hoạt động như cũ. |
| C · Tin 24 giờ | Thu gọn hàng tin, đặc biệt khi chưa có tin; giữ tạo/xem và xem thêm. | Không có khoảng trống lớn; có thể cuộn hàng tin trên màn hình nhỏ. |
| Danh sách | Đúng tên nguồn bài, trạng thái trống có hướng tiếp theo, điểm dừng khi hết trang. | Bài đầu tiên hoặc thông báo trống xuất hiện ngay khung 390 × 844; không báo hết khi vẫn còn trang. |

Kết quả trên Chrome với dữ liệu thử: không tràn ngang ở 320, 390, 760, 768, 1050, 1051 và 1366px. Khi có tin, bài đầu tiên bắt đầu ở 367px trên khung 390 × 844. Đã kiểm tra VI/EN, sáng/tối, đóng bằng Escape, chuyển người chat, tin dài, nháp, tải thêm, danh sách trống và thử lại khi lỗi. `npm run lint`, `npm run check:locales`, `npm run build` đều đạt.

Khi chưa có liên hệ, chọn “Nhắn thử cho mình” để thử giao diện.

## Đợt 2 · Các màn hình liên quan — đã triển khai local

| Màn hình | Thay đổi |
| --- | --- |
| `/profile`, `/profile/:userId` | Ưu tiên ảnh bìa, ảnh đại diện, tên, tiểu sử và bài viết. Tách sửa hồ sơ và đổi mật khẩu sang hai hộp thoại riêng. Có thể sao chép liên kết công khai. |
| `/friends`, `/search` | Lọc danh sách bạn và lời mời, tìm theo tên hoặc @username, gửi/nhận lời và hủy lời mời đã gửi. Mở hồ sơ hoặc nhắn tin với bạn bè. |
| `/notifications` | Nhóm theo ngày địa phương, lọc bằng `unreadOnly` trên API, tải thêm theo con trỏ. Đánh dấu từng mục hoặc tất cả đã đọc và đồng bộ số chưa đọc ở chuông và tiêu đề trang. |
| `/saved` | Lưu tạm bài từ bảng tin, hồ sơ hoặc trang chi tiết. Tìm theo tác giả/nội dung, lọc bài có media hoặc chỉ văn bản, bỏ lưu và hoàn tác. Mở bài gốc để xem dữ liệu mới nhất. |
| `/`, đăng ký, đăng nhập, khôi phục mật khẩu | Thu gọn biểu mẫu, thống nhất lời mời tạo tài khoản với luồng đăng ký hiện tại, cải thiện menu di động, điều hướng bàn phím và phản hồi lỗi. |
| `/chat`, `/chat?user=<id>` | Dùng chung tin và bản nháp theo từng liên hệ với chat nhanh. Trên điện thoại, chuyển giữa danh sách và cuộc trò chuyện. Nếu bạn bè nằm ngoài trang đầu, kiểm tra quan hệ qua hồ sơ công khai. |

Tin nhắn và bài đã lưu chỉ nằm trong bộ nhớ của giao diện thành viên theo từng tài khoản. Chuyển giữa các trang thành viên vẫn giữ dữ liệu; tải lại trang, rời khu vực thành viên hoặc đăng xuất sẽ xóa dữ liệu. Tin nhắn không được gửi tới người nhận. Backend chưa hỗ trợ xóa ảnh đại diện, từ chối lời mời hoặc hủy kết bạn nên giao diện chưa cung cấp các thao tác đó.

Kiểm tra trên Chrome bằng dữ liệu thử: giao diện từ 320 đến 1366px, VI/EN, sáng/tối, nội dung dài, phân trang, danh sách trống, lỗi và thử lại, chuyển từ chat nhanh sang trang tin nhắn, lưu/hoàn tác và đăng xuất. Trước khi phát hành, kiểm tra lại với tài khoản thật, quyền truy cập và kết nối realtime của thông báo.

## Đợt 3 · Bài viết và tương tác — đã triển khai local

Chọn đối tượng xem khi đăng hoặc sửa, xóa bài của mình, đổi/gỡ cảm xúc, trả lời
và quản lý bình luận. Chia sẻ qua liên kết chi tiết, xem ảnh toàn màn hình.
Đã lưu chỉ giữ ID theo phiên và kiểm tra lại quyền qua API mỗi lần mở.

[Ghi chú báo cáo, ảnh chụp, kịch bản demo và kết quả kiểm thử](docs/phase-three/README.md)

## Đợt 4 · Khi có hợp đồng chat từ backend

Chốt danh sách hội thoại, phân trang, gửi/nhận, xác nhận gửi và lỗi trước khi nối dữ liệu. Dùng chung nguồn hội thoại cho cửa sổ nhanh và hộp thư; chỉ hiển thị trạng thái online/đã đọc từ dữ liệu xác thực. Kiểm tra reconnect, trùng tin, đổi tài khoản, quyền truy cập và số chưa đọc trước khi bỏ nhãn bản thử.
