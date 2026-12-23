-- Tách với database hiện tại, file này là để thay đổi cấu trúc với 001

Alter Table teacher add column role text not null default 'teacher' check(role in ('teacher','admin'));