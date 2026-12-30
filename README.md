# school-api

API cho giáo viên gửi tin nhắn tới phụ huynh của cả lớp. Giáo viên đăng nhập, chọn lớp mình phụ trách, viết tin. Hệ thống tạo một bản ghi gửi cho từng phụ huynh có con trong lớp, ghi kênh mà phụ huynh đó chọn (SMS hoặc Zalo) và bỏ qua người đã từ chối nhận tin qua kênh này. Dự án hiện chỉ lưu tin và danh sách người nhận (trạng thái `queued`), chưa nối với nhà cung cấp SMS hay Zalo nào.

Viết bằng Node.js, Express 5 và PostgreSQL. Kèm theo là một giao diện web tĩnh: đăng nhập, lớp học, gửi tin, lịch sử, đổi mật khẩu và trang quản trị.

## Cấu trúc thư mục

```
index.js                server Express, toàn bộ route
csv.js                  hàm đọc file CSV cho phần nhập danh sách
db/001_init.sql         tạo 7 bảng (chỉ CREATE TABLE, không xóa dữ liệu)
db/002_add_role.sql     thêm cột vai trò `role` vào bảng teacher
db/003_add_channel.sql  thêm kênh nhận tin và cờ từ chối Zalo vào bảng parent
db/004_add_token_version.sql  thêm số phiên bản token vào bảng teacher
docs/du-lieu-ca-nhan.md ghi chú về quy định dữ liệu cá nhân
public/                 giao diện web
postman/                collection Postman để thử API
.postman/               cấu hình workspace của Postman (resources.yaml), Postman tự tạo
.env.example            mẫu biến môi trường
```

## Cơ sở dữ liệu

| Bảng | Nội dung |
|---|---|
| `teacher` | giáo viên, `username` không trùng, mật khẩu lưu dạng hash bcrypt, `role` là `teacher` (mặc định) hoặc `admin`, `token_version` tăng khi đổi mật khẩu |
| `class` | lớp, mỗi lớp thuộc một giáo viên |
| `student` | học sinh, mỗi em thuộc một lớp |
| `parent` | phụ huynh, `phone` không trùng, `channel` là `sms` (mặc định) hoặc `zalo`, `sms_opt_out` và `zalo_opt_out` mặc định `false` |
| `student_parent` | nối học sinh với phụ huynh (một em có thể có nhiều phụ huynh và ngược lại) |
| `message` | tin giáo viên gửi cho một lớp, xóa mềm bằng `deleted_at` |
| `message_delivery` | mỗi dòng là một lần gửi tới một phụ huynh, lưu lại số điện thoại và kênh tại thời điểm gửi |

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
   psql -d school -v ON_ERROR_STOP=1 -f db/002_add_role.sql
   psql -d school -v ON_ERROR_STOP=1 -f db/003_add_channel.sql
   psql -d school -v ON_ERROR_STOP=1 -f db/004_add_token_version.sql
   ```

   Database đã có từ trước thì chỉ chạy những file chưa chạy, theo đúng thứ tự số. Code hiện tại cần đủ cả bốn file, thiếu `004_add_token_version.sql` thì không đăng nhập được (500).

   Thông tin kết nối đang ghi cứng trong `index.js` (`localhost:5432`, database `school`, user `mac`). Đổi lại cho khớp máy của bạn.

3. Tạo file `.env` từ mẫu và sinh khóa ký JWT:

   ```bash
   cp .env.example .env
   ```

   ```bash
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```

   Dán chuỗi vừa sinh vào dòng `key=` trong `.env`. Không commit file `.env`.

4. Tạo admin đầu tiên. Route `POST /teacher` chỉ dành cho admin, nên tài khoản admin đầu tiên phải thêm thẳng vào database. Sinh hash cho mật khẩu:

   ```bash
   node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 10))" 'mat-khau-cua-ban'
   ```

   Mật khẩu gõ theo cách này sẽ nằm lại trong lịch sử shell. Với máy cá nhân dùng để học thì chấp nhận được.

   Rồi chèn vào bảng `teacher`:

   ```sql
   insert into teacher (name, username, password_hash, role)
   values ('Quan tri', 'admin', '<hash vừa sinh>', 'admin');
   ```

   Admin tạo các tài khoản giáo viên qua `POST /teacher`. Tài khoản tạo bằng route này luôn có vai trò `teacher`.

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
| Đã đổi mật khẩu hoặc tài khoản bị xóa | `Phien dang nhap khong con hieu luc, vui long dang nhap lai` |

Sai mật khẩu 5 lần trong 15 phút với cùng một địa chỉ IP và username thì `POST /login` trả về 429, kèm header `Retry-After`. Mỗi IP được sai tối đa 50 lần trong 15 phút, tính chung mọi username. Số lần sai lưu trong bộ nhớ, khởi động lại server thì đếm lại từ đầu.

## Phân quyền

Token mang theo `teacher_id` và `token_version`. Middleware `logincheck` kiểm tra token rồi đọc `role` và `token_version` từ database ở mỗi request, nên hạ quyền, đổi mật khẩu hay xóa tài khoản có tác dụng ngay. `admincheck` đứng sau và trả về 403 nếu `role` khác `admin`.

| Việc | Giáo viên | Admin |
|---|---|---|
| Xem danh sách giáo viên, lớp | được | được |
| Xem học sinh, phụ huynh | lớp mình phụ trách | được |
| Nhập danh sách từ CSV | 403 | được |
| Thêm, sửa, xóa giáo viên, lớp, học sinh, phụ huynh | 403 | được |
| Gắn, gỡ phụ huynh của học sinh | 403 | được |
| Gửi tin | lớp mình phụ trách | lớp mình phụ trách |
| Xem tin đã gửi | tin của mình | tin của mình |
| Đổi mật khẩu của chính mình | được | được |

## Danh sách API

Cột Ghi chú có chữ "admin" là route chỉ admin gọi được.

Giáo viên và lớp

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| POST | `/login` | không cần token |
| GET | `/me` | thông tin người đang đăng nhập, gồm `role` |
| GET | `/me/classes` | các lớp giáo viên đang đăng nhập phụ trách |
| PUT | `/me/password` | body `{ old_password, new_password }`, chỉ đổi được mật khẩu của người đang đăng nhập, trả về `token` mới vì token cũ hết hiệu lực |
| GET | `/teacher` | không trả về `password_hash` |
| POST | `/teacher` | admin |
| PUT, DELETE | `/teacher/:id` | admin, xóa giáo viên đang phụ trách lớp, đã gửi tin, hoặc admin cuối cùng trả về 409 |
| GET | `/class` | |
| POST | `/class` | admin |
| PUT, DELETE | `/class/:id` | admin, PUT đổi được cả giáo viên phụ trách |
| GET | `/class/:id/students` | học sinh kèm phụ huynh của lớp, giáo viên chỉ xem được lớp mình |

Học sinh và phụ huynh

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| GET | `/student` | admin |
| POST | `/student` | admin |
| PUT, DELETE | `/student/:id` | admin |
| GET | `/parent` | admin, kèm `student_count` là số học sinh đã gắn |
| POST | `/parent` | admin, body `{ name, phone, channel, sms_opt_out, zalo_opt_out }`, bắt buộc `name` và `phone`, số điện thoại trùng trả về 409 |
| PUT | `/parent/:id` | admin, body như trên, `channel` và hai cờ từ chối không gửi thì giữ giá trị cũ |
| DELETE | `/parent/:id` | admin, xóa phụ huynh còn liên kết học sinh trả về 409 |
| GET | `/student/:id/parent` | xem phụ huynh của một học sinh, giáo viên chỉ xem được học sinh lớp mình |
| POST | `/student/:id/parent` | admin, gắn phụ huynh |
| DELETE | `/student/:id/parent/:parent_id` | admin, gỡ liên kết |
| POST | `/import/students` | admin, body là nội dung CSV, header `Content-Type: text/csv` |

### Nhập từ CSV

Mỗi dòng là một học sinh, tối đa hai phụ huynh. File mẫu: `public/mau-nhap.csv`. Các cột:

```
lop, hoc_sinh, phu_huynh_1, sdt_1, quan_he_1, kenh_1, phu_huynh_2, sdt_2, quan_he_2, kenh_2
```

- Bắt buộc có `lop` và `hoc_sinh`. Có phụ huynh thì phải đủ tên, số điện thoại và quan hệ. `kenh` để trống là `sms`.
- Lớp phải được tạo trước.
- Một dòng lỗi thì cả file không được ghi. Kết quả liệt kê số dòng và lỗi.
- Trùng tên học sinh trong cùng lớp bị coi là lỗi, để nhập lại một file không tạo học sinh trùng.
- Số điện thoại đã có thì gắn phụ huynh đang có, không sửa tên. Tên khác nhau thì có cảnh báo.
- Thêm `?check=1` để chỉ kiểm tra, không ghi.
- Lưu từ Excel bằng định dạng CSV UTF-8, và để cột số điện thoại ở dạng Text để không mất số 0 ở đầu.

Tin nhắn

| Method | Đường dẫn | Ghi chú |
|---|---|---|
| POST | `/message` | body `{ class_id, title, content }`, lớp phải thuộc giáo viên đang đăng nhập |
| GET | `/message` | tin đã gửi, mới nhất trước, kèm số người nhận |
| GET | `/message/:id/deliveries` | danh sách phụ huynh nhận một tin, kênh và trạng thái gửi |

`POST /message` chạy trong một transaction: tạo tin và các dòng `message_delivery` cùng thành công hoặc cùng hủy. Kết quả trả về có trường `recipients` là số phụ huynh nhận tin.

### Kênh nhận tin

Mỗi phụ huynh có một kênh (`channel`) và hai cờ từ chối. `POST /message` chỉ xét cờ của kênh đang chọn:

| `channel` | Nhận tin khi | Không nhận khi |
|---|---|---|
| `sms` | `sms_opt_out = false` | `sms_opt_out = true` |
| `zalo` | `zalo_opt_out = false` | `zalo_opt_out = true` |

Người từ chối kênh đang chọn thì không nhận tin, hệ thống không tự chuyển sang kênh còn lại. Kênh được chép vào `message_delivery` lúc gửi, nên phụ huynh đổi kênh sau đó không làm thay đổi lịch sử.

## Giao diện web

Trang nằm trong `public/`, Express phục vụ trực tiếp.

- `index.html`: đăng nhập, lưu token vào `localStorage` rồi chuyển sang trang gửi tin.
- `class.html`: học sinh và phụ huynh của từng lớp. Giáo viên thấy lớp mình, admin thấy mọi lớp.
- `admin.html`: quản lý giáo viên, lớp, học sinh, phụ huynh và nhập CSV, chỉ dành cho admin.
- `password.html`: đổi mật khẩu của chính mình.
- `send.html`: chọn lớp, nhập tiêu đề và nội dung, gửi.
- `history.html`: danh sách tin đã gửi, bấm vào một tin để xem từng phụ huynh nhận, kênh và trạng thái.

`common.js` dùng chung cho mọi trang trừ trang đăng nhập: kiểm tra token, gắn header `Authorization`, tự đăng xuất khi API trả về 401. Nội dung tin hiển thị bằng `textContent`, nên thẻ HTML trong tin hiện ra dưới dạng chữ, không chạy được.

## Thử bằng Postman

Collection nằm trong `postman/collections/`. Các request ở đó chưa có header `Authorization`. Gọi `POST /login` trước, rồi thêm token vào request trước khi chạy.

## Hạn chế

- Admin nằm chung bảng `teacher` với giáo viên, chưa tách thành loại tài khoản riêng.
- Chưa có route đổi vai trò. Muốn nâng hoặc hạ quyền phải sửa cột `role` trong database.
- Phải tự giữ lại ít nhất một admin khi sửa `role` trong database. API chỉ chặn việc xóa admin cuối cùng.
- Giáo viên vẫn xem được số điện thoại trong lịch sử các tin mình đã gửi, kể cả khi lớp đã chuyển cho người khác.
- Giới hạn đăng nhập dựa vào địa chỉ IP. Nếu chạy sau proxy thì phải cấu hình `trust proxy` của Express, nếu không mọi người dùng chung một IP.
- Chưa lưu việc phụ huynh đồng ý nhận tin, chưa có thời hạn lưu dữ liệu và nhật ký truy cập, xem `docs/du-lieu-ca-nhan.md`.
- Chưa gửi SMS hay Zalo thật. Phần Zalo mới dừng ở việc chọn và ghi kênh, chưa gọi API của Zalo. `message_delivery` chỉ lưu trạng thái `queued`, cột `provider_message_id` luôn trống.
- Phụ huynh không có tài khoản, nên không tự chọn kênh hay từ chối tin được. Admin phải sửa giúp qua `PUT /parent/:id`.
- Thông tin kết nối database ghi cứng trong `index.js`, nên chuyển sang `.env` như khóa JWT.
- Giao diện lưu token trong `localStorage`. Nếu trang bị chèn script, script đó đọc được token. Cookie `httpOnly` an toàn hơn.
- Mã lỗi chưa thống nhất giữa các route, ví dụ id sai định dạng trả về 404 ở `DELETE /student/:id` nhưng 400 ở các route khác.
- Chưa có test tự động. `npm test` chưa được cấu hình.
