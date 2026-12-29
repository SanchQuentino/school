-- Chạy sau 002. Thêm kênh nhận tin mà phụ huynh chọn (sms hoặc zalo)
-- và cờ từ chối riêng cho Zalo. Cờ từ chối SMS (sms_opt_out) đã có từ 001

alter table parent
  add column channel text not null default 'sms' check (channel in ('sms','zalo')),
  add column zalo_opt_out boolean not null default false;
