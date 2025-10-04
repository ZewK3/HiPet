-- ==========================================
-- HiPet Database Schema v3.0 - Optimized (UUID)
-- ==========================================
-- Complete redesign with unified chat system
-- UUID as primary keys for better scalability
-- Simplified tables, cleaner structure
-- Date: October 4, 2025

-- ==========================================
-- CORE TABLES
-- ==========================================

-- ==========================================
-- LOOKUP TABLES (Master Data)
-- ==========================================

-- Species (Chủng loại thú cưng)
CREATE TABLE IF NOT EXISTS species (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    name TEXT UNIQUE NOT NULL, -- "Chó", "Mèo", "Chim", "Cá"
    slug TEXT UNIQUE, -- "dog", "cat", "bird", "fish" - for translation key
    is_active BOOLEAN DEFAULT 1,
    display_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Breeds (Giống loài thú cưng)
CREATE TABLE IF NOT EXISTS breeds (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    species_uuid TEXT NOT NULL,
    name TEXT NOT NULL, -- "Golden Retriever", "Mèo Anh lông ngắn"
    slug TEXT, -- "golden-retriever", "british-shorthair" - for translation key
    is_active BOOLEAN DEFAULT 1,
    display_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (species_uuid) REFERENCES species(uuid),
    UNIQUE(species_uuid, name)
);

-- Provinces (Tỉnh/Thành phố Việt Nam)
CREATE TABLE IF NOT EXISTS provinces (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    name TEXT UNIQUE NOT NULL, -- "Hà Nội", "TP Hồ Chí Minh"
    slug TEXT UNIQUE, -- "ha-noi", "ho-chi-minh" - for translation key
    region TEXT, -- "north", "central", "south" - for filtering
    is_active BOOLEAN DEFAULT 1,
    display_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- USER & PET TABLES
-- ==========================================

-- Users Table (UUID Primary Key)
CREATE TABLE IF NOT EXISTS users (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    phone TEXT,
    role TEXT CHECK (role IN ('user', 'admin', 'support')) DEFAULT 'user',
    balance INTEGER DEFAULT 0,
    location TEXT, -- Chỉ lưu tên thành phố
    bio TEXT,
    avatar_url TEXT,
    rating REAL DEFAULT 5.0,
    total_pet_views INTEGER DEFAULT 0,
    total_pet_favorites INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Pets Table (UUID Primary Key)
CREATE TABLE IF NOT EXISTS pets (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    user_uuid TEXT NOT NULL,
    breed_uuid TEXT NOT NULL, -- Foreign key to breeds table
    gender TEXT CHECK (gender IN ('male', 'female', 'unknown')) DEFAULT 'unknown',
    age_months INTEGER, -- Tuổi tính bằng tháng
    vaccinated BOOLEAN DEFAULT 0, -- Đã tiêm chủng chưa
    price INTEGER NOT NULL DEFAULT 0,
    quantity INTEGER DEFAULT 1, -- Số lượng
    status TEXT CHECK (status IN ('available', 'pending', 'sold_out', 'hidden', 'deleted')) DEFAULT 'pending',
    province_uuid TEXT, -- Foreign key to provinces table
    description TEXT,
    view_count INTEGER DEFAULT 0,
    favorite_count INTEGER DEFAULT 0,
    rating REAL DEFAULT 0, -- Đánh giá 0-5 sao
    rating_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_uuid) REFERENCES users(uuid) ON DELETE CASCADE,
    FOREIGN KEY (breed_uuid) REFERENCES breeds(uuid),
    FOREIGN KEY (province_uuid) REFERENCES provinces(uuid)
);

-- Pet Images (UUID Primary Key)
CREATE TABLE IF NOT EXISTS pet_images (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    pet_uuid TEXT NOT NULL,
    url TEXT NOT NULL,
    storage_key TEXT,
    alt_text TEXT,
    is_primary BOOLEAN DEFAULT 0,
    file_size INTEGER,
    mime_type TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (pet_uuid) REFERENCES pets(uuid) ON DELETE CASCADE
);

-- ==========================================
-- UNIFIED CHAT SYSTEM (Single Table)
-- ==========================================

-- Chat Messages - Unified table for all chat types (UUID)
CREATE TABLE IF NOT EXISTS chat_messages (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    room_id TEXT NOT NULL, -- ID của phòng chat
    chat_type TEXT CHECK (chat_type IN ('private', 'group', 'support')) NOT NULL, -- Loại chat
    sender_uuid TEXT NOT NULL,
    receiver_uuid TEXT, -- NULL nếu là group/support
    content TEXT NOT NULL,
    message_type TEXT CHECK (message_type IN ('text', 'image', 'system')) DEFAULT 'text', -- Chỉ text, image (cho private), system
    image_url TEXT, -- Chỉ dùng cho private chat
    is_read BOOLEAN DEFAULT 0,
    read_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_uuid) REFERENCES users(uuid) ON DELETE CASCADE,
    FOREIGN KEY (receiver_uuid) REFERENCES users(uuid) ON DELETE SET NULL
);

-- Chat Rooms - Tracking active chat rooms (UUID)
CREATE TABLE IF NOT EXISTS chat_rooms (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    room_id TEXT UNIQUE NOT NULL,
    room_type TEXT CHECK (room_type IN ('private', 'group', 'support')) NOT NULL,
    room_name TEXT, -- Tên phòng (cho group chat)
    user1_uuid TEXT, -- User 1 (for private chat)
    user2_uuid TEXT, -- User 2 (for private chat)
    support_agent_uuid TEXT, -- UUID của support agent (cho support chat)
    is_active BOOLEAN DEFAULT 1,
    last_message_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user1_uuid) REFERENCES users(uuid) ON DELETE CASCADE,
    FOREIGN KEY (user2_uuid) REFERENCES users(uuid) ON DELETE CASCADE,
    FOREIGN KEY (support_agent_uuid) REFERENCES users(uuid) ON DELETE SET NULL
);

-- ==========================================
-- TRANSACTIONS & ORDERS
-- ==========================================

-- Transactions (UUID Primary Key)
CREATE TABLE IF NOT EXISTS transactions (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    buyer_uuid TEXT NOT NULL,
    seller_uuid TEXT NOT NULL,
    pet_uuid TEXT NOT NULL,
    quantity INTEGER DEFAULT 1,
    amount INTEGER NOT NULL,
    status TEXT CHECK (status IN ('pending', 'paid', 'shipping', 'completed', 'cancelled', 'refunded')) DEFAULT 'pending',
    payment_method TEXT,
    shipping_address TEXT,
    tracking_number TEXT,
    notes TEXT,
    completed_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (buyer_uuid) REFERENCES users(uuid),
    FOREIGN KEY (seller_uuid) REFERENCES users(uuid),
    FOREIGN KEY (pet_uuid) REFERENCES pets(uuid)
);

-- ==========================================
-- WALLET & PAYMENTS
-- ==========================================

-- Wallet Transactions (UUID Primary Key)
CREATE TABLE IF NOT EXISTS wallet_transactions (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    user_uuid TEXT NOT NULL,
    type TEXT CHECK (type IN ('deposit', 'withdraw', 'payment', 'refund', 'commission')) NOT NULL,
    amount INTEGER NOT NULL,
    status TEXT CHECK (status IN ('pending', 'completed', 'failed', 'cancelled')) DEFAULT 'pending',
    description TEXT,
    reference_uuid TEXT, -- UUID giao dịch liên quan
    balance_before INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_uuid) REFERENCES users(uuid)
);

-- ==========================================
-- SUPPORT SYSTEM
-- ==========================================

-- Support Tickets (UUID Primary Key)
CREATE TABLE IF NOT EXISTS support_tickets (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    user_uuid TEXT NOT NULL,
    assigned_to_uuid TEXT, -- Support agent UUID
    category TEXT NOT NULL,
    priority TEXT CHECK (priority IN ('low', 'normal', 'high', 'urgent')) DEFAULT 'normal',
    status TEXT CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')) DEFAULT 'open',
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    resolution TEXT,
    resolved_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_uuid) REFERENCES users(uuid),
    FOREIGN KEY (assigned_to_uuid) REFERENCES users(uuid)
);

-- ==========================================
-- OTHER FEATURES
-- ==========================================

-- Favorites (UUID Primary Key)
CREATE TABLE IF NOT EXISTS favorites (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    user_uuid TEXT NOT NULL,
    pet_uuid TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_uuid) REFERENCES users(uuid) ON DELETE CASCADE,
    FOREIGN KEY (pet_uuid) REFERENCES pets(uuid) ON DELETE CASCADE,
    UNIQUE(user_uuid, pet_uuid)
);

-- Reviews & Ratings (UUID Primary Key)
CREATE TABLE IF NOT EXISTS reviews (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    reviewer_uuid TEXT NOT NULL,
    pet_uuid TEXT NOT NULL,
    transaction_uuid TEXT,
    rating INTEGER CHECK (rating >= 1 AND rating <= 5) NOT NULL,
    comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (reviewer_uuid) REFERENCES users(uuid),
    FOREIGN KEY (pet_uuid) REFERENCES pets(uuid),
    FOREIGN KEY (transaction_uuid) REFERENCES transactions(uuid),
    UNIQUE(reviewer_uuid, pet_uuid, transaction_uuid)
);

-- Notifications (UUID Primary Key)
CREATE TABLE IF NOT EXISTS notifications (
    uuid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    user_uuid TEXT NOT NULL,
    type TEXT CHECK (type IN ('message', 'transaction', 'review', 'system', 'support')) NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    is_read BOOLEAN DEFAULT 0,
    read_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_uuid) REFERENCES users(uuid)
);

-- System Settings (Keep INTEGER for internal use)
CREATE TABLE IF NOT EXISTS system_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL,
    value TEXT NOT NULL,
    description TEXT,
    category TEXT DEFAULT 'general',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- INDEXES FOR PERFORMANCE
-- ==========================================

-- Lookup Tables Indexes
CREATE INDEX IF NOT EXISTS idx_species_slug ON species(slug);
CREATE INDEX IF NOT EXISTS idx_species_is_active ON species(is_active);
CREATE INDEX IF NOT EXISTS idx_breeds_species_uuid ON breeds(species_uuid);
CREATE INDEX IF NOT EXISTS idx_breeds_slug ON breeds(slug);
CREATE INDEX IF NOT EXISTS idx_breeds_is_active ON breeds(is_active);
CREATE INDEX IF NOT EXISTS idx_provinces_slug ON provinces(slug);
CREATE INDEX IF NOT EXISTS idx_provinces_region ON provinces(region);
CREATE INDEX IF NOT EXISTS idx_provinces_is_active ON provinces(is_active);
CREATE INDEX IF NOT EXISTS idx_translations_key ON translations(key);
CREATE INDEX IF NOT EXISTS idx_translations_language ON translations(language);
CREATE INDEX IF NOT EXISTS idx_translations_category ON translations(category);

-- User Indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_location ON users(location);

-- Pet Indexes
CREATE INDEX IF NOT EXISTS idx_pets_user_uuid ON pets(user_uuid);
CREATE INDEX IF NOT EXISTS idx_pets_breed_uuid ON pets(breed_uuid);
CREATE INDEX IF NOT EXISTS idx_pets_province_uuid ON pets(province_uuid);
CREATE INDEX IF NOT EXISTS idx_pets_status ON pets(status);
CREATE INDEX IF NOT EXISTS idx_pets_price ON pets(price);
CREATE INDEX IF NOT EXISTS idx_pets_created_at ON pets(created_at);

-- Pet Images Indexes
CREATE INDEX IF NOT EXISTS idx_pet_images_pet_uuid ON pet_images(pet_uuid);
CREATE INDEX IF NOT EXISTS idx_pet_images_is_primary ON pet_images(is_primary);

-- Chat Indexes (Critical for performance)
CREATE INDEX IF NOT EXISTS idx_chat_messages_room_id ON chat_messages(room_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_chat_type ON chat_messages(chat_type);
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender_uuid ON chat_messages(sender_uuid);
CREATE INDEX IF NOT EXISTS idx_chat_messages_receiver_uuid ON chat_messages(receiver_uuid);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON chat_messages(created_at);

CREATE INDEX IF NOT EXISTS idx_chat_rooms_room_id ON chat_rooms(room_id);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_room_type ON chat_rooms(room_type);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_user1_uuid ON chat_rooms(user1_uuid);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_user2_uuid ON chat_rooms(user2_uuid);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_support_agent_uuid ON chat_rooms(support_agent_uuid);
CREATE INDEX IF NOT EXISTS idx_chat_rooms_is_active ON chat_rooms(is_active);

-- Transaction Indexes
CREATE INDEX IF NOT EXISTS idx_transactions_buyer_uuid ON transactions(buyer_uuid);
CREATE INDEX IF NOT EXISTS idx_transactions_seller_uuid ON transactions(seller_uuid);
CREATE INDEX IF NOT EXISTS idx_transactions_pet_uuid ON transactions(pet_uuid);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);

-- Wallet Indexes
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user_uuid ON wallet_transactions(user_uuid);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_type ON wallet_transactions(type);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_status ON wallet_transactions(status);

-- Support Indexes
CREATE INDEX IF NOT EXISTS idx_support_tickets_user_uuid ON support_tickets(user_uuid);
CREATE INDEX IF NOT EXISTS idx_support_tickets_assigned_to_uuid ON support_tickets(assigned_to_uuid);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);

-- Favorites Indexes
CREATE INDEX IF NOT EXISTS idx_favorites_user_uuid ON favorites(user_uuid);
CREATE INDEX IF NOT EXISTS idx_favorites_pet_uuid ON favorites(pet_uuid);

-- Reviews Indexes
CREATE INDEX IF NOT EXISTS idx_reviews_pet_uuid ON reviews(pet_uuid);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewer_uuid ON reviews(reviewer_uuid);

-- Notifications Indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_uuid ON notifications(user_uuid);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);

-- ==========================================
-- TRIGGERS
-- ==========================================

-- Update user rating when new review is added
CREATE TRIGGER IF NOT EXISTS update_user_rating_on_review
    AFTER INSERT ON reviews
    BEGIN
        -- Update pet rating
        UPDATE pets SET 
            rating = (SELECT AVG(rating) FROM reviews WHERE pet_uuid = NEW.pet_uuid),
            rating_count = (SELECT COUNT(*) FROM reviews WHERE pet_uuid = NEW.pet_uuid)
        WHERE uuid = NEW.pet_uuid;
        
        -- Update user rating (owner of pet)
        UPDATE users SET 
            rating = (
                SELECT AVG(r.rating) 
                FROM reviews r 
                JOIN pets p ON r.pet_uuid = p.uuid 
                WHERE p.user_uuid = (SELECT user_uuid FROM pets WHERE uuid = NEW.pet_uuid)
            )
        WHERE uuid = (SELECT user_uuid FROM pets WHERE uuid = NEW.pet_uuid);
    END;

-- Update pet view/favorite counts
CREATE TRIGGER IF NOT EXISTS update_pet_view_count
    AFTER UPDATE ON pets
    WHEN NEW.view_count > OLD.view_count
    BEGIN
        UPDATE users SET 
            total_pet_views = (SELECT SUM(view_count) FROM pets WHERE user_uuid = NEW.user_uuid)
        WHERE uuid = NEW.user_uuid;
    END;

CREATE TRIGGER IF NOT EXISTS update_pet_favorite_count
    AFTER INSERT ON favorites
    BEGIN
        UPDATE pets SET favorite_count = favorite_count + 1 WHERE uuid = NEW.pet_uuid;
        UPDATE users SET 
            total_pet_favorites = (SELECT SUM(favorite_count) FROM pets WHERE user_uuid = (SELECT user_uuid FROM pets WHERE uuid = NEW.pet_uuid))
        WHERE uuid = (SELECT user_uuid FROM pets WHERE uuid = NEW.pet_uuid);
    END;

CREATE TRIGGER IF NOT EXISTS decrease_pet_favorite_count
    AFTER DELETE ON favorites
    BEGIN
        UPDATE pets SET favorite_count = favorite_count - 1 WHERE uuid = OLD.pet_uuid;
        UPDATE users SET 
            total_pet_favorites = (SELECT SUM(favorite_count) FROM pets WHERE user_uuid = (SELECT user_uuid FROM pets WHERE uuid = OLD.pet_uuid))
        WHERE uuid = (SELECT user_uuid FROM pets WHERE uuid = OLD.pet_uuid);
    END;

-- Update timestamps
CREATE TRIGGER IF NOT EXISTS update_users_timestamp
    AFTER UPDATE ON users
    BEGIN
        UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE uuid = NEW.uuid;
    END;

CREATE TRIGGER IF NOT EXISTS update_translations_timestamp
    AFTER UPDATE ON translations
    BEGIN
        UPDATE translations SET updated_at = CURRENT_TIMESTAMP WHERE uuid = NEW.uuid;
    END;

CREATE TRIGGER IF NOT EXISTS update_pets_timestamp
    AFTER UPDATE ON pets
    BEGIN
        UPDATE pets SET updated_at = CURRENT_TIMESTAMP WHERE uuid = NEW.uuid;
    END;

CREATE TRIGGER IF NOT EXISTS update_chat_rooms_timestamp
    AFTER UPDATE ON chat_rooms
    BEGIN
        UPDATE chat_rooms SET updated_at = CURRENT_TIMESTAMP WHERE uuid = NEW.uuid;
    END;

-- Update chat room last_message_at when new message
CREATE TRIGGER IF NOT EXISTS update_chat_room_last_message
    AFTER INSERT ON chat_messages
    BEGIN
        UPDATE chat_rooms 
        SET last_message_at = CURRENT_TIMESTAMP 
        WHERE room_id = NEW.room_id;
    END;

-- Update wallet balance
CREATE TRIGGER IF NOT EXISTS update_user_balance_on_wallet_transaction
    AFTER INSERT ON wallet_transactions
    WHEN NEW.status = 'completed'
    BEGIN
        UPDATE users SET balance = NEW.balance_after WHERE uuid = NEW.user_uuid;
    END;

-- ==========================================
-- INITIAL DATA
-- ==========================================
-- NOTE: Seed data will be inserted via backend API or migration script
-- to generate proper UUIDs and maintain relationships

-- Example structure for manual seeding:
/*
-- Species
INSERT INTO species (uuid, name, slug, display_order) VALUES
('uuid-1', 'Chó', 'dog', 1),
('uuid-2', 'Mèo', 'cat', 2);

-- Breeds
INSERT INTO breeds (uuid, species_uuid, name, slug, display_order) VALUES
('breed-uuid-1', 'uuid-1', 'Golden Retriever', 'golden-retriever', 1);

-- Translations
INSERT INTO translations (key, language, value, category) VALUES
('species.dog', 'vi', 'Chó', 'species'),
('species.dog', 'en', 'Dog', 'species'),
('breed.golden-retriever', 'vi', 'Golden Retriever', 'breed'),
('breed.golden-retriever', 'en', 'Golden Retriever', 'breed');
*/



-- System settings
INSERT OR REPLACE INTO system_settings (key, value, description, category) VALUES
('maintenance_mode', '0', 'Chế độ bảo trì hệ thống', 'system'),
('max_pet_images', '10', 'Số lượng ảnh tối đa cho mỗi pet', 'pets'),
('commission_rate', '5.0', 'Tỷ lệ hoa hồng (%)', 'payment'),
('min_withdrawal', '100000', 'Số tiền rút tối thiểu (VND)', 'payment'),
('chat_history_days', '90', 'Số ngày lưu lịch sử chat', 'chat'),
('support_response_time', '24', 'Thời gian phản hồi support (giờ)', 'support');

-- ==========================================
-- VIEWS FOR COMMON QUERIES
-- ==========================================

-- Active private chats
CREATE VIEW IF NOT EXISTS active_private_chats AS
SELECT 
    cr.room_id,
    cr.user1_uuid,
    cr.user2_uuid,
    u1.name as user1_name,
    u2.name as user2_name,
    cr.last_message_at,
    (SELECT content FROM chat_messages WHERE room_id = cr.room_id ORDER BY created_at DESC LIMIT 1) as last_message
FROM chat_rooms cr
LEFT JOIN users u1 ON cr.user1_uuid = u1.uuid
LEFT JOIN users u2 ON cr.user2_uuid = u2.uuid
WHERE cr.room_type = 'private' AND cr.is_active = 1;

-- Active support chats
CREATE VIEW IF NOT EXISTS active_support_chats AS
SELECT 
    cr.room_id,
    cr.user1_uuid,
    cr.support_agent_uuid,
    u.name as user_name,
    s.name as agent_name,
    cr.last_message_at,
    (SELECT COUNT(*) FROM chat_messages WHERE room_id = cr.room_id AND is_read = 0) as unread_count
FROM chat_rooms cr
LEFT JOIN users u ON cr.user1_uuid = u.uuid
LEFT JOIN users s ON cr.support_agent_uuid = s.uuid
WHERE cr.room_type = 'support' AND cr.is_active = 1;

-- Available pets with details
CREATE VIEW IF NOT EXISTS available_pets_view AS
SELECT 
    p.*,
    b.name as breed_name,
    b.slug as breed_slug,
    s.name as species_name,
    s.slug as species_slug,
    pr.name as province_name,
    pr.slug as province_slug,
    pr.region as province_region,
    u.name as seller_name,
    u.location as seller_location,
    u.rating as seller_rating,
    (SELECT url FROM pet_images WHERE pet_uuid = p.uuid AND is_primary = 1 LIMIT 1) as primary_image,
    (SELECT COUNT(*) FROM pet_images WHERE pet_uuid = p.uuid) as image_count
FROM pets p
JOIN breeds b ON p.breed_uuid = b.uuid
JOIN species s ON b.species_uuid = s.uuid
LEFT JOIN provinces pr ON p.province_uuid = pr.uuid
JOIN users u ON p.user_uuid = u.uuid
WHERE p.status = 'available' AND p.quantity > 0;

-- ==========================================
-- SCHEMA VERSION
-- ==========================================

INSERT OR REPLACE INTO system_settings (key, value, description, category) VALUES
('schema_version', '3.0.0', 'Database schema version', 'system'),
('schema_updated_at', CURRENT_TIMESTAMP, 'Last schema update', 'system');

-- ==========================================
-- END OF SCHEMA v3.0
-- ==========================================
