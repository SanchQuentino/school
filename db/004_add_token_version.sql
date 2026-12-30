-- Chạy sau 003. Mỗi token ghi lại token_version lúc đăng nhập.
-- Đổi mật khẩu thì tăng số này lên 1, token mang số cũ sẽ bị từ chối

alter table teacher
  add column token_version integer not null default 0;