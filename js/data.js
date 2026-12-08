window.APP_DATA = {
  positions: [
    "Nhân viên Kinh doanh",
    "Nhân viên Chăm sóc khách hàng (CSKH)",
    "Nhân viên Telesales",
    "Nhân viên Marketing",
    "Nhân viên Content / Media",
    "Nhân viên Thiết kế đồ hoạ",
    "Nhân viên IT / Kỹ thuật",
    "Nhân viên Hành chính - Nhân sự",
    "Nhân viên Kế toán",
    "Nhân viên Seeding",
    "Nhân viên Telegram / Zalo",
    "Quản lý / Trưởng nhóm",
    "Thực tập sinh",
    "Vị trí khác"
  ],
  martialStatus: [
    "Độc thân",
    "Đã kết hôn",
    "Ly hôn",
    "Khác"
  ],
  countries: [
    "Việt Nam",
    "Trung Quốc",
    "Campuchia",
    "Lào",
    "Thái Lan",
    "Philippines",
    "Malaysia",
    "Indonesia",
    "Myanmar",
    "Singapore",
    "Đài Loan",
    "Hàn Quốc",
    "Nhật Bản",
    "Ấn Độ",
    "Khác"
  ],
  folks: [
    "Kinh",
    "Tày",
    "Thái",
    "Mường",
    "Khmer",
    "Hoa",
    "Nùng",
    "H'Mông",
    "Dao",
    "Gia Rai",
    "Ê Đê",
    "Ba Na",
    "Sán Chay",
    "Chăm",
    "Cơ Ho",
    "Xơ Đăng",
    "Sán Dìu",
    "Hrê",
    "Ra Glai",
    "Mnông",
    "Thổ",
    "Stiêng",
    "Khơ Mú",
    "Bru - Vân Kiều",
    "Giáy",
    "Cơ Tu",
    "Giẻ Triêng",
    "Tà Ôi",
    "Mạ",
    "Co",
    "Chơ Ro",
    "Xinh Mun",
    "Hà Nhì",
    "Chu Ru",
    "Lào",
    "La Chí",
    "La Ha",
    "Phù Lá",
    "La Hủ",
    "Lự",
    "Ngái",
    "Chứt",
    "Lô Lô",
    "Mảng",
    "Pà Thẻn",
    "Cống",
    "Bố Y",
    "Si La",
    "Cờ Lao",
    "La Ha",
    "Cơ Lao",
    "Khác"
  ],
  skills: [
    "Không biết",
    "Biết cơ bản",
    "Thành thạo",
    "Rất thành thạo",
    "Chuyên nghiệp"
  ],
  classifications: [
    "Xuất sắc",
    "Giỏi",
    "Khá",
    "Trung bình",
    "Chưa tốt nghiệp"
  ],
  languages: [
    "Tiếng Anh",
    "Tiếng Trung",
    "Tiếng Nhật",
    "Tiếng Hàn",
    "Tiếng Thái",
    "Tiếng Lào",
    "Tiếng Khmer",
    "Tiếng Pháp",
    "Tiếng Nga",
    "Tiếng Tây Ban Nha",
    "Tiếng Đức",
    "Tiếng Malaysia",
    "Tiếng Philippines"
  ],
  months: [
    "Tháng 1","Tháng 2","Tháng 3","Tháng 4","Tháng 5","Tháng 6",
    "Tháng 7","Tháng 8","Tháng 9","Tháng 10","Tháng 11","Tháng 12"
  ],
  years: (function(){
    var out = [];
    // Include future years for study and employment periods.
    var lastYear = new Date().getFullYear() + 10;
    for (var y = lastYear; y >= 1970; y--) out.push(String(y));
    return out;
  })()
};

// Keep the copyright year current on every page load.
if (typeof document !== "undefined") {
  var copyrightYear = document.getElementById("copyrightYear");
  if (copyrightYear) copyrightYear.textContent = String(new Date().getFullYear());
}
