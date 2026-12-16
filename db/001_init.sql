-- 001_init.sql: tao toan bo cau truc database tu dau (chi CREATE, khong DROP, khong du lieu).
-- Chay tren mot database TRONG. Neu bang da ton tai, script se bao loi va dung lai,
-- nhu vay khong bao gio ghi de hay xoa du lieu that.
-- Thu tu: bang duoc tham chieu phai tao truoc bang tham chieu toi no.

-- 1. Giao vien
create table teacher (
  id            serial primary key,
  name          text not null,
  username      text not null unique,
  password_hash text not null
);

-- 2. Lop (moi lop do mot giao vien phu trach)
create table class (
  id         serial primary key,
  name       text not null,
  teacher_id integer not null references teacher(id)
);

-- 3. Hoc sinh
create table student (
  id       serial primary key,
  name     text not null,
  class_id integer not null references class(id)
);

-- 4. Phu huynh
create table parent (
  id          serial primary key,
  name        text not null,
  phone       text not null unique,
  sms_opt_out boolean not null default false
);

-- 5. Lien ket hoc sinh - phu huynh (nhieu - nhieu)
create table student_parent (
  student_id   integer not null references student(id),
  parent_id    integer not null references parent(id),
  relationship text,
  primary key (student_id, parent_id)
);

-- 6. Tin nhan giao vien gui cho mot lop
create table message (
  id         serial primary key,
  teacher_id integer not null references teacher(id),
  class_id   integer not null references class(id),
  title      text not null,
  content    text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

-- 7. Ket qua gui tin toi tung phu huynh
create table message_delivery (
  message_id          integer not null references message(id),
  parent_id           integer not null references parent(id),
  phone               text not null,
  channel             text not null default 'sms',
  status              text not null default 'queued'
                      check (status in ('queued', 'sent', 'delivered', 'failed')),
  provider_message_id text,
  error_message       text,
  sent_at             timestamptz,
  primary key (message_id, parent_id)
);
