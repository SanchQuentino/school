-- Chạy sau 002. Thêm kênh nhận tin mà phụ huynh chọn: sms hoặc zalo

alter table parent add column channel text not null default 'sms' check (channel in ('sms','zalo'));
