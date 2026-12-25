-- Host schools in Vinh, taken from apps/api/prisma/data/vinh-university.json.
-- Includes wards of Vinh city and Cửa Lò. Safe to run again: existing codes are left unchanged.
-- Requires PostgreSQL 18 (uuidv7) and the host_schools table from the EduPractic schema.

INSERT INTO host_schools (id, code, name, address, is_active, created_at, updated_at)
VALUES
  (uuidv7(), 'NA100', 'Trường PTDT nội trú THPT tỉnh Nghệ An', 'Số 98, đường Mai Hắc Đế, phường Vinh Phú, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA101', 'Trường PTDT nội trú THPT số 2 Nghệ An', 'Khối Hòa Hợp, phường Vinh Phú, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA102', 'Trường PT năng khiếu TDTT Nghệ An', 'Số 98 đường Đội Cung, phường Thành Vinh, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA117', 'Trường THPT Chuyên - Đại học Vinh', '182 Lê Duẩn, phường Trường Vinh, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA118', 'Trường THPT Chuyên Phan Bội Châu', '119 Đường Lê Hồng Phong, phường Trường Vinh, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA123', 'Trường THPT Cửa Lò', 'Khối Nghi Hương, phường Cửa Lò, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA124', 'Trường THPT Cửa Lò 2', 'Khối Nghi Thu 1, phường Cửa Lò, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA138', 'Trường THPT Hà Huy Tập', 'Số 8, đường Phan Bội Châu, phường Thành Vinh, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA142', 'Trường THPT Huỳnh Thúc Kháng', 'Số 62, Đường Lê Hồng Phong, phường Thành Vinh, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA147', 'Trường THPT Lê Viết Thuật', 'Số 147, đường Phong Định Cảng, phường Trường Vinh, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA155', 'Trường THPT Nghi Lộc 3', 'Xóm Tân Nghĩa, phường Vinh Lộc, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA196', 'Trường Thực hành Sư phạm - Đại học Vinh', 'Phường Trường Vinh, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA301', 'Trường PT CLC Phượng Hoàng', 'Phường Trường Vinh, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA302', 'Trường PT Hermann Gmeiner Vinh', 'Phường Trường Vinh, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA311', 'Trường THPT Nguyễn Huệ', '247B Lê Duẩn, phường Trường Vinh, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA313', 'Trường THPT Nguyễn Trãi', 'Số 9, đường Mai Hắc Đế, phường Vinh Hưng, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (uuidv7(), 'NA314', 'Trường THPT Nguyễn Trường Tộ - Vinh', 'Số 56, đường Phan Thái Ất, khối Yên Toàn, phường Vinh Phú, tỉnh Nghệ An', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT (code) DO NOTHING;

SELECT code, name, address, is_active
FROM host_schools
WHERE code IN (
  'NA100', 'NA101', 'NA102', 'NA117', 'NA118', 'NA123', 'NA124',
  'NA138', 'NA142', 'NA147', 'NA155', 'NA196', 'NA301', 'NA302',
  'NA311', 'NA313', 'NA314'
)
ORDER BY code;
