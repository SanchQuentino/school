# Ghi chú về dữ liệu cá nhân

Tra cứu ngày 30/12/2026, không phải tư vấn pháp lý. Phần Luật đọc từ [bản toàn văn trên luattri.com](https://luattri.com/library/luat/91-2025-qh15-bao-ve-du-lieu-ca-nhan). Nghị định 356/2025/NĐ-CP chỉ đọc được [bản tóm tắt của LexData](https://lexdata.vn/van-ban-phap-luat/nghi-dinh-356-2025-nd-cp/). Trước khi dùng với trường thật, cần đối chiếu bản gốc trên Công báo và hỏi người phụ trách pháp lý của trường.

Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 có hiệu lực từ 01/01/2026. Ứng dụng lưu tên và lớp của học sinh, tên, số điện thoại và quan hệ của phụ huynh, nên thuộc phạm vi luật này.

| Điều | Nội dung chính | Dự án hiện tại |
|---|---|---|
| 4 | Người có dữ liệu được biết, xem, sửa, yêu cầu xóa, rút lại đồng ý | Admin sửa giúp được. Chưa có quy trình nhận yêu cầu |
| 9 | Đồng ý phải tự nguyện, rõ ràng, theo từng mục đích, lưu lại được. Im lặng không phải là đồng ý | Chưa lưu việc đồng ý. Hai cờ từ chối mặc định `false` không chứng minh phụ huynh đã đồng ý |
| 14 | Xóa khi đã xong mục đích hoặc hết thời hạn lưu trữ | Chưa có thời hạn lưu. Phụ huynh đã có trong lịch sử gửi tin thì không xóa được (409) |
| 19 | Một số trường hợp không cần đồng ý, ví dụ phục vụ hoạt động của cơ quan nhà nước | Chưa rõ trường học có thuộc trường hợp nào |
| 21 | Hồ sơ đánh giá tác động, nộp trong 60 ngày từ ngày đầu xử lý dữ liệu | Việc của trường, làm trước khi dùng thật |
| 23 | Báo cơ quan chuyên trách trong 72 giờ từ khi phát hiện vi phạm có thể gây hại | Chưa có nhật ký truy cập để biết ai đã xem gì |
| 24 | Người đại diện theo pháp luật thực hiện quyền thay trẻ em. Công bố đời sống riêng tư của trẻ từ đủ 7 tuổi cần cả trẻ và người đại diện đồng ý | Danh sách lớp chỉ hiện sau khi đăng nhập |

## Chưa xác nhận được

- Số điện thoại nằm trong danh mục dữ liệu cơ bản hay không (Điều 3 của Nghị định 356).
- Miễn trừ ở Điều 38 của Luật dành cho doanh nghiệp nhỏ và hộ kinh doanh, chưa rõ có áp dụng cho trường học không.
- Mức phạt. Có Nghị định 330/2026/NĐ-CP về xử phạt, chưa đọc.

## Việc nên làm trong dự án

1. Lưu thời điểm và cách phụ huynh đồng ý nhận tin.
2. Cho phép ẩn danh phụ huynh trong lịch sử gửi tin khi có yêu cầu xóa.
3. Ghi nhật ký xem và sửa dữ liệu phụ huynh.
4. Dùng HTTPS khi đưa lên mạng.
5. Không dùng dữ liệu thật để thử hoặc commit file CSV thật lên GitHub.
