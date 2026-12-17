# school-api

API cho giáo viên gửi tin nhắn tới phụ huynh của cả lớp. Giáo viên đăng nhập, chọn lớp mình phụ trách, viết tin. Hệ thống tạo một bản ghi gửi cho từng phụ huynh có con trong lớp, bỏ qua phụ huynh đã từ chối nhận SMS. Dự án hiện chỉ lưu tin và danh sách người nhận (trạng thái `queued`), chưa nối với nhà cung cấp SMS nào.

Viết bằng Node.js, Express 5 và PostgreSQL. Kèm theo là một giao diện web tĩnh gồm ba trang: đăng nhập, gửi tin, lịch sử.

## Cấu trúc thư mục

```
index.js          server Express, toàn bộ route
db/001_init.sql   tạo 7 bảng (chỉ CREATE TABLE, không xóa dữ liệu)
public/           giao diện web: index.html (đăng nhập), send.html, history.html
postman/          collection Postman để thử API
.postman/         cấu hình workspace của Postman (resources.yaml), Postman tự tạo
.env.example      mẫu biến môi trường
```

## Cơ sở dữ liệu

| Bảng | Nội dung |
|---|---|
| `teacher` | giáo viên, `username` không trùng, mật khẩu lưu dạng hash bcrypt |
| `class` | lớp, mỗi lớp thuộc một giáo viên |
| `student` | học sinh, mỗi em thuộc một lớp |
| `parent` | phụ huynh, `phone` không trùng, `sms_opt_out` mặc định `false` |
| `student_parent` | nối học sinh với phụ huynh (một em có thể có nhiều phụ huynh và ngược lại) |
| `message` | tin giáo viên gửi cho một lớp, xóa mềm bằng `deleted_at` |
| `message_delivery` | mỗi dòng là một lần gửi tới một phụ huynh, lưu lại số điện thoại tại thời điểm gửi |

Thứ tự tạo bảng trong `001_init.sql` theo khóa ngoại: bảng được tham chiếu phải có trước. Chạy file lần thứ hai sẽ dừng ở lỗi `relation "teacher" already exists` mà không thay đổi gì.

## Cài đặt

Cần Node.js 18 trở lên (Express 5 yêu cầu từ 18) và PostgreSQL. Dự án được chạy thử trên Node 22.

1. Cài thư viện:

   ```bash
   npm install
   ```

2. Tạo database và các bảng:

   ```bash
   createdb school
   psql -d school -v ON_ERROR_STOP=1 -f db/001_init.sql
   ```

   Thông tin kết nối đang ghi cứng trong `index.js` (`localhost:5432`, database `school`, user `mac`). Đổi lại cho khớp máy của bạn.

3. Tạo file `.env` từ mẫu và sinh khóa ký JWT:

   ```bash
   cp .env.example .env
   ```

   ```bash
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```

   Dán chuỗi vừa sinh vào dòng `key=` trong `.env`. Không commit file `.env`.

4. Tạo giáo viên đầu tiên. Route `POST /teacher` cần đăng nhập, nên tài khoản đầu tiên phải thêm thẳng vào database. Sinh hash cho mật khẩu:

   ```bash
   node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 10))" 'mat-khau-cua-ban'
   ```

   Mật khẩu gõ theo cách này sẽ nằm lại trong lịch sử shell. Với máy cá nhân dùng để học thì chấp nhận được.

   Rồi chèn vào bảng `teacher`:

   ```sql
   insert into teacher (name, username, password_hash)
   values ('Nguyen Van A', 'nguyenvana', '<hash vừa sinh>');
   ```

5. Chạy server:

   ```bash
   node index.js
   ```

   Server chạy ở cổng 3001. Mở http://localhost:3001 để vào trang đăng nhập.

## Xác thực

`POST /login` nhận `{ "username", "password" }` và trả về token JWT có hạn 1 giờ. Mọi route khác cần header:

```
Authorization: Bearer <token>
```

Các trường hợp sau đều trả về 401:

| Trường hợp | Thông báo |
|---|---|
| Không có header, hoặc header thiếu chữ `Bearer ` | `Loi khong co token` |
| Token bị sửa | `Token khong hop le` |
| Token hết hạn | `Token da het han, vui long dang nhap lai` |

## Danh sách API

Giáo viên và lớp

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| POST | `/login` | không cần token |
| GET | `/me` | thông tin giáo viên đang đăng nhập |
| GET | `/me/classes` | các lớp giáo viên đang đăng nhập phụ trách |
| GET, POST | `/teacher` | GET không trả về `password_hash` |
| PUT, DELETE | `/teacher/:id` | chỉ sửa, xóa được chính mình (khác thì 403) |
| GET, POST | `/class` | |
| PUT, DELETE | `/class/:id` | |

Học sinh và phụ huynh

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET, POST | `/student` | |
| PUT, DELETE | `/student/:id` | |
| GET, POST | `/parent` | số điện thoại trùng trả về 409 |
| PUT, DELETE | `/parent/:id` | xóa phụ huynh còn liên kết học sinh trả về 409 |
| GET, POST | `/student/:id/parent` | xem, thêm phụ huynh của một học sinh |
| DELETE | `/student/:id/parent/:parent_id` | bỏ liên kết |

Tin nhắn

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| POST | `/message` | body `{ class_id, title, content }`, lớp phải thuộc giáo viên đang đăng nhập |
| GET | `/message` | tin đã gửi, mới nhất trước, kèm số người nhận |
| GET | `/message/:id/deliveries` | danh sách phụ huynh nhận một tin và trạng thái gửi |

`POST /message` chạy trong một transaction: tạo tin và các dòng `message_delivery` cùng thành công hoặc cùng hủy. Kết quả trả về có trường `recipients` là số phụ huynh nhận tin.

## Giao diện web

Trang nằm trong `public/`, Express phục vụ trực tiếp.

- `index.html`: đăng nhập, lưu token vào `localStorage` rồi chuyển sang trang gửi tin.
- `send.html`: chọn lớp, nhập tiêu đề và nội dung, gửi.
- `history.html`: danh sách tin đã gửi, bấm vào một tin để xem từng phụ huynh nhận.

`common.js` dùng chung cho hai trang sau: kiểm tra token, gắn header `Authorization`, tự đăng xuất khi API trả về 401. Nội dung tin hiển thị bằng `textContent`, nên thẻ HTML trong tin hiện ra dưới dạng chữ, không chạy được.

## Thử bằng Postman

Collection nằm trong `postman/collections/`. Các request ở đó chưa có header `Authorization`. Gọi `POST /login` trước, rồi thêm token vào request trước khi chạy.

## Hạn chế

- Phân quyền mới có ở `/teacher/:id` và các route `/message`. Các route lớp, học sinh, phụ huynh chỉ kiểm tra đã đăng nhập. Ví dụ giáo viên A gọi `PUT /class/:id` được với lớp của giáo viên B, kể cả đổi `teacher_id` sang mình rồi gửi tin cho phụ huynh lớp đó. `GET /class`, `GET /student`, `GET /parent` trả về toàn bộ dữ liệu, không lọc theo giáo viên.
- Chưa có vai trò quản trị. Vì `POST /teacher` cần đăng nhập, mọi giáo viên đã đăng nhập đều tạo được tài khoản giáo viên mới.
- Chưa gửi SMS thật. `message_delivery` chỉ lưu trạng thái `queued`.
- Thông tin kết nối database ghi cứng trong `index.js`, nên chuyển sang `.env` như khóa JWT.
- Giao diện lưu token trong `localStorage`. Nếu trang bị chèn script, script đó đọc được token. Cookie `httpOnly` an toàn hơn.
- Mã lỗi chưa thống nhất giữa các route, ví dụ id sai định dạng trả về 404 ở `DELETE /student/:id` nhưng 400 ở các route khác.
- Chưa có test tự động. `npm test` chưa được cấu hình.
