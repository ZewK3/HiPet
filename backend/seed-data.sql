-- ==========================================
-- HiPet Seed Data - Master Data & Translations
-- ==========================================
-- Run this after schema initialization
-- Date: October 5, 2025

-- ==========================================
-- 1. SPECIES (8 chủng loại)
-- ==========================================

INSERT OR IGNORE INTO species (uuid, name, slug, display_order) VALUES
('550e8400-e29b-41d4-a716-446655440001', 'Chó', 'dog', 1),
('550e8400-e29b-41d4-a716-446655440002', 'Mèo', 'cat', 2),
('550e8400-e29b-41d4-a716-446655440003', 'Chim', 'bird', 3),
('550e8400-e29b-41d4-a716-446655440004', 'Cá', 'fish', 4),
('550e8400-e29b-41d4-a716-446655440005', 'Hamster', 'hamster', 5),
('550e8400-e29b-41d4-a716-446655440006', 'Thỏ', 'rabbit', 6),
('550e8400-e29b-41d4-a716-446655440007', 'Rùa', 'turtle', 7),
('550e8400-e29b-41d4-a716-446655440099', 'Khác', 'other', 99);

-- ==========================================
-- 2. BREEDS (Giống loài - Top 130+)
-- ==========================================

-- Chó (24 giống)
INSERT OR IGNORE INTO breeds (uuid, species_uuid, name, slug, display_order) VALUES
('breed-dog-001', '550e8400-e29b-41d4-a716-446655440001', 'Alaska Malamute', 'alaska-malamute', 1),
('breed-dog-002', '550e8400-e29b-41d4-a716-446655440001', 'Beagle', 'beagle', 2),
('breed-dog-003', '550e8400-e29b-41d4-a716-446655440001', 'Bulldog Pháp', 'french-bulldog', 3),
('breed-dog-004', '550e8400-e29b-41d4-a716-446655440001', 'Bulldog Anh', 'english-bulldog', 4),
('breed-dog-005', '550e8400-e29b-41d4-a716-446655440001', 'Chihuahua', 'chihuahua', 5),
('breed-dog-006', '550e8400-e29b-41d4-a716-446655440001', 'Corgi', 'corgi', 6),
('breed-dog-007', '550e8400-e29b-41d4-a716-446655440001', 'Dachshund', 'dachshund', 7),
('breed-dog-008', '550e8400-e29b-41d4-a716-446655440001', 'Doberman', 'doberman', 8),
('breed-dog-009', '550e8400-e29b-41d4-a716-446655440001', 'Golden Retriever', 'golden-retriever', 9),
('breed-dog-010', '550e8400-e29b-41d4-a716-446655440001', 'Husky Siberian', 'siberian-husky', 10),
('breed-dog-011', '550e8400-e29b-41d4-a716-446655440001', 'Labrador Retriever', 'labrador-retriever', 11),
('breed-dog-012', '550e8400-e29b-41d4-a716-446655440001', 'Pomeranian', 'pomeranian', 12),
('breed-dog-013', '550e8400-e29b-41d4-a716-446655440001', 'Poodle', 'poodle', 13),
('breed-dog-014', '550e8400-e29b-41d4-a716-446655440001', 'Pug', 'pug', 14),
('breed-dog-015', '550e8400-e29b-41d4-a716-446655440001', 'Rottweiler', 'rottweiler', 15),
('breed-dog-016', '550e8400-e29b-41d4-a716-446655440001', 'Samoyed', 'samoyed', 16),
('breed-dog-017', '550e8400-e29b-41d4-a716-446655440001', 'Shiba Inu', 'shiba-inu', 17),
('breed-dog-018', '550e8400-e29b-41d4-a716-446655440001', 'Shih Tzu', 'shih-tzu', 18),
('breed-dog-019', '550e8400-e29b-41d4-a716-446655440001', 'Yorkshire Terrier', 'yorkshire-terrier', 19),
('breed-dog-020', '550e8400-e29b-41d4-a716-446655440001', 'Chó Béc Giê', 'belgian-shepherd', 20),
('breed-dog-021', '550e8400-e29b-41d4-a716-446655440001', 'Chó Nhật', 'japanese-spitz', 21),
('breed-dog-022', '550e8400-e29b-41d4-a716-446655440001', 'Chó Phú Quốc', 'phu-quoc-ridgeback', 22),
('breed-dog-098', '550e8400-e29b-41d4-a716-446655440001', 'Chó Lai', 'mixed-breed-dog', 98),
('breed-dog-099', '550e8400-e29b-41d4-a716-446655440001', 'Giống Khác', 'other-dog', 99);

-- Mèo (16 giống)
INSERT OR IGNORE INTO breeds (uuid, species_uuid, name, slug, display_order) VALUES
('breed-cat-001', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Anh Lông Ngắn', 'british-shorthair', 1),
('breed-cat-002', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Anh Lông Dài', 'british-longhair', 2),
('breed-cat-003', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Ba Tư', 'persian', 3),
('breed-cat-004', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Bengal', 'bengal', 4),
('breed-cat-005', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Birman', 'birman', 5),
('breed-cat-006', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Exotic Shorthair', 'exotic-shorthair', 6),
('breed-cat-007', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Maine Coon', 'maine-coon', 7),
('breed-cat-008', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Munchkin', 'munchkin', 8),
('breed-cat-009', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Ragdoll', 'ragdoll', 9),
('breed-cat-010', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Scotland', 'scottish-fold', 10),
('breed-cat-011', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Siamese', 'siamese', 11),
('breed-cat-012', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Sphynx', 'sphynx', 12),
('breed-cat-013', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Ta', 'domestic-cat', 13),
('breed-cat-014', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Vân', 'tabby', 14),
('breed-cat-098', '550e8400-e29b-41d4-a716-446655440002', 'Mèo Lai', 'mixed-breed-cat', 98),
('breed-cat-099', '550e8400-e29b-41d4-a716-446655440002', 'Giống Khác', 'other-cat', 99);

-- Chim (10 giống)
INSERT OR IGNORE INTO breeds (uuid, species_uuid, name, slug, display_order) VALUES
('breed-bird-001', '550e8400-e29b-41d4-a716-446655440003', 'Aly', 'cockatiel', 1),
('breed-bird-002', '550e8400-e29b-41d4-a716-446655440003', '앵무새', 'parrot', 2),
('breed-bird-003', '550e8400-e29b-41d4-a716-446655440003', 'Bồ câu', 'pigeon', 3),
('breed-bird-004', '550e8400-e29b-41d4-a716-446655440003', 'Cánh cụt', 'lovebird', 4),
('breed-bird-005', '550e8400-e29b-41d4-a716-446655440003', 'Chào mào', 'hwamei', 5),
('breed-bird-006', '550e8400-e29b-41d4-a716-446655440003', 'Chích chòe', 'sparrow', 6),
('breed-bird-007', '550e8400-e29b-41d4-a716-446655440003', 'Chim cảnh', 'canary', 7),
('breed-bird-008', '550e8400-e29b-41d4-a716-446655440003', 'Sáo', 'mynah', 8),
('breed-bird-009', '550e8400-e29b-41d4-a716-446655440003', 'Vẹt', 'budgerigar', 9),
('breed-bird-099', '550e8400-e29b-41d4-a716-446655440003', 'Giống Khác', 'other-bird', 99);

-- Cá (9 giống)
INSERT OR IGNORE INTO breeds (uuid, species_uuid, name, slug, display_order) VALUES
('breed-fish-001', '550e8400-e29b-41d4-a716-446655440004', 'Cá Bảy Màu', 'guppy', 1),
('breed-fish-002', '550e8400-e29b-41d4-a716-446655440004', 'Cá Béta', 'betta', 2),
('breed-fish-003', '550e8400-e29b-41d4-a716-446655440004', 'Cá Disco', 'discus', 3),
('breed-fish-004', '550e8400-e29b-41d4-a716-446655440004', 'Cá Hồng Anh', 'goldfish', 4),
('breed-fish-005', '550e8400-e29b-41d4-a716-446655440004', 'Cá Kói', 'koi', 5),
('breed-fish-006', '550e8400-e29b-41d4-a716-446655440004', 'Cá La Hán', 'flowerhorn', 6),
('breed-fish-007', '550e8400-e29b-41d4-a716-446655440004', 'Cá Rồng', 'arowana', 7),
('breed-fish-008', '550e8400-e29b-41d4-a716-446655440004', 'Cá Than Hồ', 'neon-tetra', 8),
('breed-fish-099', '550e8400-e29b-41d4-a716-446655440004', 'Giống Khác', 'other-fish', 99);

-- Hamster, Thỏ, Rùa, Khác (còn lại)
INSERT OR IGNORE INTO breeds (uuid, species_uuid, name, slug, display_order) VALUES
-- Hamster
('breed-hamster-001', '550e8400-e29b-41d4-a716-446655440005', 'Hamster Bear', 'syrian-hamster', 1),
('breed-hamster-002', '550e8400-e29b-41d4-a716-446655440005', 'Hamster Campbell', 'campbell-hamster', 2),
('breed-hamster-003', '550e8400-e29b-41d4-a716-446655440005', 'Hamster Robo', 'roborovski-hamster', 3),
('breed-hamster-004', '550e8400-e29b-41d4-a716-446655440005', 'Hamster Winter White', 'winter-white-hamster', 4),
('breed-hamster-099', '550e8400-e29b-41d4-a716-446655440005', 'Giống Khác', 'other-hamster', 99),
-- Thỏ
('breed-rabbit-001', '550e8400-e29b-41d4-a716-446655440006', 'Thỏ Hà Lan', 'dutch-rabbit', 1),
('breed-rabbit-002', '550e8400-e29b-41d4-a716-446655440006', 'Thỏ New Zealand', 'new-zealand-rabbit', 2),
('breed-rabbit-003', '550e8400-e29b-41d4-a716-446655440006', 'Thỏ Tai Cụp', 'lop-rabbit', 3),
('breed-rabbit-004', '550e8400-e29b-41d4-a716-446655440006', 'Thỏ Ta', 'domestic-rabbit', 4),
('breed-rabbit-099', '550e8400-e29b-41d4-a716-446655440006', 'Giống Khác', 'other-rabbit', 99),
-- Rùa
('breed-turtle-001', '550e8400-e29b-41d4-a716-446655440007', 'Rùa Bá Ba', 'softshell-turtle', 1),
('breed-turtle-002', '550e8400-e29b-41d4-a716-446655440007', 'Rùa Brazilian', 'red-eared-slider', 2),
('breed-turtle-003', '550e8400-e29b-41d4-a716-446655440007', 'Rùa Cạn', 'box-turtle', 3),
('breed-turtle-004', '550e8400-e29b-41d4-a716-446655440007', 'Rùa Sụ', 'sulcata-tortoise', 4),
('breed-turtle-099', '550e8400-e29b-41d4-a716-446655440007', 'Giống Khác', 'other-turtle', 99),
-- Khác
('breed-other-001', '550e8400-e29b-41d4-a716-446655440099', 'Chồn Cảnh', 'ferret', 1),
('breed-other-002', '550e8400-e29b-41d4-a716-446655440099', 'Nhím Cảnh', 'hedgehog', 2),
('breed-other-003', '550e8400-e29b-41d4-a716-446655440099', 'Sóc Cảnh', 'squirrel', 3),
('breed-other-004', '550e8400-e29b-41d4-a716-446655440099', 'Guinea Pig', 'guinea-pig', 4),
('breed-other-099', '550e8400-e29b-41d4-a716-446655440099', 'Giống Khác', 'other-pet', 99);

-- ==========================================
-- 3. PROVINCES (63 Tỉnh/Thành Việt Nam)
-- ==========================================

INSERT OR IGNORE INTO provinces (uuid, name, slug, region, display_order) VALUES
-- Thành phố trực thuộc TW
('province-001', 'Hà Nội', 'ha-noi', 'north', 1),
('province-002', 'TP Hồ Chí Minh', 'ho-chi-minh', 'south', 2),
('province-003', 'Đà Nẵng', 'da-nang', 'central', 3),
('province-004', 'Cần Thơ', 'can-tho', 'south', 4),
('province-005', 'Hải Phòng', 'hai-phong', 'north', 5),
-- Bắc (27 tỉnh)
('province-010', 'Bắc Giang', 'bac-giang', 'north', 10),
('province-011', 'Bắc Kạn', 'bac-kan', 'north', 11),
('province-012', 'Bắc Ninh', 'bac-ninh', 'north', 12),
('province-013', 'Cao Bằng', 'cao-bang', 'north', 13),
('province-014', 'Điện Biên', 'dien-bien', 'north', 14),
('province-015', 'Hà Giang', 'ha-giang', 'north', 15),
('province-016', 'Hà Nam', 'ha-nam', 'north', 16),
('province-017', 'Hải Dương', 'hai-duong', 'north', 17),
('province-018', 'Hòa Bình', 'hoa-binh', 'north', 18),
('province-019', 'Hưng Yên', 'hung-yen', 'north', 19),
('province-020', 'Lào Cai', 'lao-cai', 'north', 20),
('province-021', 'Lạng Sơn', 'lang-son', 'north', 21),
('province-022', 'Lai Châu', 'lai-chau', 'north', 22),
('province-023', 'Nam Định', 'nam-dinh', 'north', 23),
('province-024', 'Ninh Bình', 'ninh-binh', 'north', 24),
('province-025', 'Phú Thọ', 'phu-tho', 'north', 25),
('province-026', 'Quảng Ninh', 'quang-ninh', 'north', 26),
('province-027', 'Sơn La', 'son-la', 'north', 27),
('province-028', 'Thái Bình', 'thai-binh', 'north', 28),
('province-029', 'Thái Nguyên', 'thai-nguyen', 'north', 29),
('province-030', 'Tuyên Quang', 'tuyen-quang', 'north', 30),
('province-031', 'Vĩnh Phúc', 'vinh-phuc', 'north', 31),
('province-032', 'Yên Bái', 'yen-bai', 'north', 32),
-- Trung (16 tỉnh)
('province-040', 'Bình Định', 'binh-dinh', 'central', 40),
('province-041', 'Đắk Lắk', 'dak-lak', 'central', 41),
('province-042', 'Đắk Nông', 'dak-nong', 'central', 42),
('province-043', 'Gia Lai', 'gia-lai', 'central', 43),
('province-044', 'Hà Tĩnh', 'ha-tinh', 'central', 44),
('province-045', 'Khánh Hòa', 'khanh-hoa', 'central', 45),
('province-046', 'Kon Tum', 'kon-tum', 'central', 46),
('province-047', 'Lâm Đồng', 'lam-dong', 'central', 47),
('province-048', 'Nghệ An', 'nghe-an', 'central', 48),
('province-049', 'Phú Yên', 'phu-yen', 'central', 49),
('province-050', 'Quảng Bình', 'quang-binh', 'central', 50),
('province-051', 'Quảng Nam', 'quang-nam', 'central', 51),
('province-052', 'Quảng Ngãi', 'quang-ngai', 'central', 52),
('province-053', 'Quảng Trị', 'quang-tri', 'central', 53),
('province-054', 'Thanh Hóa', 'thanh-hoa', 'central', 54),
('province-055', 'Thừa Thiên Huế', 'thua-thien-hue', 'central', 55),
-- Nam (20 tỉnh)
('province-060', 'An Giang', 'an-giang', 'south', 60),
('province-061', 'Bà Rịa - Vũng Tàu', 'ba-ria-vung-tau', 'south', 61),
('province-062', 'Bạc Liêu', 'bac-lieu', 'south', 62),
('province-063', 'Bến Tre', 'ben-tre', 'south', 63),
('province-064', 'Bình Dương', 'binh-duong', 'south', 64),
('province-065', 'Bình Phước', 'binh-phuoc', 'south', 65),
('province-066', 'Bình Thuận', 'binh-thuan', 'south', 66),
('province-067', 'Cà Mau', 'ca-mau', 'south', 67),
('province-068', 'Đồng Nai', 'dong-nai', 'south', 68),
('province-069', 'Đồng Tháp', 'dong-thap', 'south', 69),
('province-070', 'Hậu Giang', 'hau-giang', 'south', 70),
('province-071', 'Kiên Giang', 'kien-giang', 'south', 71),
('province-072', 'Long An', 'long-an', 'south', 72),
('province-073', 'Ninh Thuận', 'ninh-thuan', 'south', 73),
('province-074', 'Sóc Trăng', 'soc-trang', 'south', 74),
('province-075', 'Tây Ninh', 'tay-ninh', 'south', 75),
('province-076', 'Tiền Giang', 'tien-giang', 'south', 76),
('province-077', 'Trà Vinh', 'tra-vinh', 'south', 77),
('province-078', 'Vĩnh Long', 'vinh-long', 'south', 78);

-- ==========================================
-- 4. TRANSLATIONS (Đa ngôn ngữ UI)
-- ==========================================

-- Species Translations
INSERT OR IGNORE INTO translations (key, language, value, category) VALUES
-- Tiếng Việt
('species.dog', 'vi', 'Chó', 'species'),
('species.cat', 'vi', 'Mèo', 'species'),
('species.bird', 'vi', 'Chim', 'species'),
('species.fish', 'vi', 'Cá', 'species'),
('species.hamster', 'vi', 'Hamster', 'species'),
('species.rabbit', 'vi', 'Thỏ', 'species'),
('species.turtle', 'vi', 'Rùa', 'species'),
('species.other', 'vi', 'Khác', 'species'),
-- English
('species.dog', 'en', 'Dog', 'species'),
('species.cat', 'en', 'Cat', 'species'),
('species.bird', 'en', 'Bird', 'species'),
('species.fish', 'en', 'Fish', 'species'),
('species.hamster', 'en', 'Hamster', 'species'),
('species.rabbit', 'en', 'Rabbit', 'species'),
('species.turtle', 'en', 'Turtle', 'species'),
('species.other', 'en', 'Other', 'species');

-- UI Translations (Common)
INSERT OR IGNORE INTO translations (key, language, value, category) VALUES
-- Buttons
('ui.button.submit', 'vi', 'Gửi', 'ui'),
('ui.button.submit', 'en', 'Submit', 'ui'),
('ui.button.cancel', 'vi', 'Hủy', 'ui'),
('ui.button.cancel', 'en', 'Cancel', 'ui'),
('ui.button.save', 'vi', 'Lưu', 'ui'),
('ui.button.save', 'en', 'Save', 'ui'),
('ui.button.edit', 'vi', 'Sửa', 'ui'),
('ui.button.edit', 'en', 'Edit', 'ui'),
('ui.button.delete', 'vi', 'Xóa', 'ui'),
('ui.button.delete', 'en', 'Delete', 'ui'),
('ui.button.search', 'vi', 'Tìm kiếm', 'ui'),
('ui.button.search', 'en', 'Search', 'ui'),
-- Labels
('ui.label.species', 'vi', 'Chủng loại', 'ui'),
('ui.label.species', 'en', 'Species', 'ui'),
('ui.label.breed', 'vi', 'Giống loài', 'ui'),
('ui.label.breed', 'en', 'Breed', 'ui'),
('ui.label.province', 'vi', 'Tỉnh/Thành phố', 'ui'),
('ui.label.province', 'en', 'Province/City', 'ui'),
('ui.label.price', 'vi', 'Giá', 'ui'),
('ui.label.price', 'en', 'Price', 'ui'),
('ui.label.quantity', 'vi', 'Số lượng', 'ui'),
('ui.label.quantity', 'en', 'Quantity', 'ui'),
('ui.label.gender', 'vi', 'Giới tính', 'ui'),
('ui.label.gender', 'en', 'Gender', 'ui'),
-- Gender values
('ui.gender.male', 'vi', 'Đực', 'ui'),
('ui.gender.male', 'en', 'Male', 'ui'),
('ui.gender.female', 'vi', 'Cái', 'ui'),
('ui.gender.female', 'en', 'Female', 'ui'),
('ui.gender.unknown', 'vi', 'Không rõ', 'ui'),
('ui.gender.unknown', 'en', 'Unknown', 'ui'),
-- Region translations
('ui.region.north', 'vi', 'Miền Bắc', 'ui'),
('ui.region.north', 'en', 'Northern', 'ui'),
('ui.region.central', 'vi', 'Miền Trung', 'ui'),
('ui.region.central', 'en', 'Central', 'ui'),
('ui.region.south', 'vi', 'Miền Nam', 'ui'),
('ui.region.south', 'en', 'Southern', 'ui');

-- ==========================================
-- END OF SEED DATA
-- ==========================================
