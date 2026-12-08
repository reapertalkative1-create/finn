# CREATE-CV · FINNIE HR

Công cụ web tĩnh, tạo ảnh CV phong cách poster xanh/chibi. Mở `index.html` bằng Chrome hoặc Edge; trên Windows có thể chạy `MO_TOOL.cmd`. Xem `HUONG-DAN.txt`.

## Bản sửa
- Giữ form, các bước nhập liệu, bản nháp, danh mục dữ liệu, tải/dán ảnh và kiểm tra thông tin từ source gốc.
- Thay bộ xuất PDF bằng `js/image-export.js` sử dụng Canvas 2D. Preview và xuất ảnh dùng cùng một renderer, không cần CDN hay html2canvas.
- PNG/JPG, 1024/2048 px, chiều cao tự động. Ẩn thông tin liên hệ/giấy tờ mặc định; tên file và footer lấy từ HR nhập hoặc FINNIE.
- Chữ và hình ảnh được vẽ trên thiết bị; không gửi dữ liệu lên máy chủ. Bản nháp lưu theo thao tác người dùng.
- Có thể triển khai thư mục này lên hosting tĩnh; chưa xác nhận triển khai Cloudflare thực tế.

## Giới hạn
Mẫu mới là thiết kế vector lấy cảm hứng từ ảnh tham khảo, không sao chép nguyên hình 3D. Địa giới hành chính là dữ liệu cũ từ source gốc. Tệp ZIP không bao gồm CV ứng viên thực tế. Kiểm thử Chromium trong môi trường kiểm tra dùng mã nhúng vì truy cập file:// bị chặn tại môi trường đó.


### Revision 3
Updated template decoration masks and layout measurements; compact experience cards, MM/YYYY date formatting, long-content layout and safe high-resolution export. See HUONG-DAN.txt for usage and test limitations.
