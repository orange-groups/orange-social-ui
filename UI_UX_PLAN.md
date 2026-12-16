# Orange — kế hoạch UI/UX

Mục tiêu: mở `/home` là thấy nội dung, liên hệ được với bạn bè mà không rời bảng tin. Giữ màu cam, nền kem, chữ Be Vietnam Pro và các biến màu sáng/tối hiện có. Phạm vi đợt này là giao diện thành viên ở bản local.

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

Trước khi triển khai: kiểm tra lại bằng tài khoản thật với dữ liệu và quyền truy cập thực tế. Khi chưa có liên hệ, chọn “Nhắn thử cho mình” để thử giao diện. Rời `/home` hoặc tải lại trang sẽ xóa tin và bản nháp của chat thử.

## Đợt 2 · Các màn hình liên quan

1. Hồ sơ: ưu tiên ảnh, tên, tiểu sử, bài viết. Đưa thao tác xóa ảnh vào menu và tách cài đặt tài khoản khỏi nội dung công khai.
2. Bạn bè và tìm kiếm: liên kết sang hồ sơ và điểm mở chat, giảm độ nổi bật của hành động hủy kết bạn. Thử tình huống chưa có bạn, chưa có yêu cầu và kết quả nhiều trang.
3. Thông báo và đã lưu: phân biệt đã đọc/chưa đọc, nhóm theo ngày, đồng bộ tiêu đề và trạng thái rỗng. Xác nhận nguồn bài đã lưu vì bản local còn dùng dữ liệu xem trước.
4. Trang giới thiệu và xác thực: rà lại các đường dẫn, thông điệp đăng ký/giữ chỗ, chiều cao biểu mẫu và độ nhất quán thương hiệu trên bản triển khai.

## Đợt 3 · Khi có hợp đồng chat từ backend

Chốt danh sách hội thoại, phân trang, gửi/nhận, xác nhận gửi và lỗi trước khi nối dữ liệu. Dùng chung nguồn hội thoại cho cửa sổ nhanh và hộp thư; chỉ hiển thị trạng thái online/đã đọc từ dữ liệu xác thực. Kiểm tra reconnect, trùng tin, đổi tài khoản, quyền truy cập và số chưa đọc trước khi bỏ nhãn bản thử.
