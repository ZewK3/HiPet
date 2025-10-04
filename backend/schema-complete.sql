-- HiPet Complete Database Schema
-- Consolidated schema for production deployment
-- Includes: Core tables, Version control, Chat system, Support portal

-- =====================================
-- CORE TABLES
-- =====================================

-- Users table with all essential fields
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    phone TEXT,
    role TEXT CHECK (role IN ('user', 'seller', 'buyer', 'admin', 'moderator', 'support', 'premium')) DEFAULT 'user',
    subscription_type TEXT CHECK (subscription_type IN ('free', 'basic', 'premium', 'enterprise')) DEFAULT 'free',
    subscription_expires_at DATETIME,
    balance INTEGER DEFAULT 0,
    escrow_balance INTEGER DEFAULT 0,
    location TEXT,
    address TEXT,
    bio TEXT,
    avatar_url TEXT,
    avatar_key TEXT,
    business_name TEXT,
    business_verified BOOLEAN DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    is_verified BOOLEAN DEFAULT 0,
    email_verified BOOLEAN DEFAULT 0,
    phone_verified BOOLEAN DEFAULT 0,
    id_verified BOOLEAN DEFAULT 0,
    trust_score INTEGER DEFAULT 100,
    total_sales INTEGER DEFAULT 0,
    total_purchases INTEGER DEFAULT 0,
    rating REAL DEFAULT 5.0,
    review_count INTEGER DEFAULT 0,
    response_rate REAL DEFAULT 100.0,
    last_activity_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    referral_code TEXT UNIQUE,
    two_factor_enabled BOOLEAN DEFAULT 0,
    marketing_consent BOOLEAN DEFAULT 1,
    language_preference TEXT DEFAULT 'vi',
    timezone TEXT DEFAULT 'Asia/Ho_Chi_Minh',
    currency_preference TEXT DEFAULT 'VND',
    is_deleted BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    version INTEGER DEFAULT 1
);

-- Pets table
CREATE TABLE IF NOT EXISTS pets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    breed TEXT NOT NULL,
    species TEXT NOT NULL,
    age_months INTEGER,
    gender TEXT CHECK (gender IN ('male', 'female', 'unknown')),
    color TEXT,
    weight REAL,
    height REAL,
    price INTEGER NOT NULL DEFAULT 0,
    currency TEXT DEFAULT 'VND',
    status TEXT CHECK (status IN ('available', 'sold', 'reserved', 'pending', 'rejected', 'hidden', 'deleted')) DEFAULT 'pending',
    description TEXT,
    health_status TEXT,
    vaccination_status TEXT,
    health_certificate BOOLEAN DEFAULT 0,
    medical_records TEXT,
    care_instructions TEXT,
    personality TEXT,
    location TEXT,
    is_featured BOOLEAN DEFAULT 0,
    is_urgent BOOLEAN DEFAULT 0,
    view_count INTEGER DEFAULT 0,
    favorite_count INTEGER DEFAULT 0,
    contact_count INTEGER DEFAULT 0,
    last_contacted_at DATETIME,
    featured_until DATETIME,
    urgent_until DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    version INTEGER DEFAULT 1,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Pet images
CREATE TABLE IF NOT EXISTS pet_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pet_id INTEGER NOT NULL,
    url TEXT NOT NULL,
    storage_key TEXT,
    alt_text TEXT,
    is_primary BOOLEAN DEFAULT 0,
    display_order INTEGER DEFAULT 0,
    file_size INTEGER,
    mime_type TEXT,
    width INTEGER,
    height INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE
);

-- Transactions
CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL,
    buyer_id INTEGER NOT NULL,
    seller_id INTEGER NOT NULL,
    pet_id INTEGER NOT NULL,
    amount INTEGER NOT NULL,
    currency TEXT DEFAULT 'VND',
    status TEXT CHECK (status IN ('pending', 'paid', 'shipped', 'delivered', 'completed', 'cancelled', 'refunded', 'disputed')) DEFAULT 'pending',
    payment_method TEXT,
    payment_reference TEXT,
    escrow_amount INTEGER DEFAULT 0,
    shipping_address TEXT,
    tracking_number TEXT,
    notes TEXT,
    completed_at DATETIME,
    shipped_at DATETIME,
    delivered_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    version INTEGER DEFAULT 1,
    FOREIGN KEY (buyer_id) REFERENCES users(id),
    FOREIGN KEY (seller_id) REFERENCES users(id),
    FOREIGN KEY (pet_id) REFERENCES pets(id)
);

-- Messages (private messaging)
CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL,
    sender_id INTEGER NOT NULL,
    receiver_id INTEGER NOT NULL,
    pet_id INTEGER,
    transaction_id INTEGER,
    subject TEXT,
    content TEXT NOT NULL,
    is_read BOOLEAN DEFAULT 0,
    read_at DATETIME,
    message_type TEXT CHECK (message_type IN ('text', 'image', 'file', 'system')) DEFAULT 'text',
    attachment_url TEXT,
    attachment_key TEXT,
    reply_to_id INTEGER,
    is_deleted BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    version INTEGER DEFAULT 1,
    FOREIGN KEY (sender_id) REFERENCES users(id),
    FOREIGN KEY (receiver_id) REFERENCES users(id),
    FOREIGN KEY (pet_id) REFERENCES pets(id),
    FOREIGN KEY (transaction_id) REFERENCES transactions(id),
    FOREIGN KEY (reply_to_id) REFERENCES messages(id)
);

-- Chat messages (support chat)
CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id TEXT NOT NULL,
    sender_id INTEGER,
    receiver_id INTEGER,
    sender_name TEXT NOT NULL,
    sender_type TEXT CHECK (sender_type IN ('user', 'support', 'admin', 'bot')) DEFAULT 'user',
    content TEXT NOT NULL,
    message_type TEXT CHECK (message_type IN ('text', 'image', 'file', 'system', 'join', 'leave')) DEFAULT 'text',
    attachment_url TEXT,
    attachment_key TEXT,
    is_deleted BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(id),
    FOREIGN KEY (receiver_id) REFERENCES users(id)
);

-- Favorites
CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    pet_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE,
    UNIQUE(user_id, pet_id)
);

-- Wallet transactions
CREATE TABLE IF NOT EXISTS wallet_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL,
    user_id INTEGER NOT NULL,
    type TEXT CHECK (type IN ('deposit', 'withdraw', 'payment', 'refund', 'commission', 'bonus', 'penalty')) NOT NULL,
    amount INTEGER NOT NULL,
    currency TEXT DEFAULT 'VND',
    status TEXT CHECK (status IN ('pending', 'completed', 'failed', 'cancelled')) DEFAULT 'pending',
    reference_id TEXT,
    reference_type TEXT,
    description TEXT,
    payment_method TEXT,
    external_reference TEXT,
    fee_amount INTEGER DEFAULT 0,
    balance_before INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    processed_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    version INTEGER DEFAULT 1,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- System settings
CREATE TABLE IF NOT EXISTS system_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL,
    value TEXT NOT NULL,
    description TEXT,
    data_type TEXT DEFAULT 'string',
    is_public BOOLEAN DEFAULT 0,
    category TEXT DEFAULT 'general',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    version INTEGER DEFAULT 1
);

-- =====================================
-- VERSION CONTROL SYSTEM
-- =====================================

-- User-specific versions table
CREATE TABLE IF NOT EXISTS user_versions (
    user_id INTEGER NOT NULL,
    version_user REAL DEFAULT 0.001,
    version_transaction REAL DEFAULT 0.001, 
    version_message REAL DEFAULT 0.001,
    version_favorite REAL DEFAULT 0.001,
    version_wallet REAL DEFAULT 0.001,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- =====================================
-- WEBSOCKET CHAT SYSTEM
-- =====================================

-- WebSocket rooms tracking
CREATE TABLE IF NOT EXISTS websocket_rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id TEXT UNIQUE NOT NULL,
    room_type TEXT CHECK (room_type IN ('support', 'general', 'private')) DEFAULT 'support',
    user_id INTEGER,
    support_id INTEGER,
    status TEXT CHECK (status IN ('active', 'closed', 'pending')) DEFAULT 'active',
    last_activity DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    closed_at DATETIME,
    cleanup_pending BOOLEAN DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (support_id) REFERENCES users(id)
);

-- WebSocket messages (temporary storage)
CREATE TABLE IF NOT EXISTS websocket_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id TEXT NOT NULL,
    sender_id INTEGER,
    sender_name TEXT NOT NULL,
    sender_type TEXT CHECK (sender_type IN ('user', 'support', 'admin', 'bot')) DEFAULT 'user',
    content TEXT NOT NULL,
    message_type TEXT CHECK (message_type IN ('text', 'image', 'file', 'system', 'join', 'leave', 'typing')) DEFAULT 'text',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME DEFAULT (datetime('now', '+1 day')),
    FOREIGN KEY (sender_id) REFERENCES users(id)
);

-- =====================================
-- SUPPORT PORTAL TABLES
-- =====================================

-- Support tickets
CREATE TABLE IF NOT EXISTS support_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL,
    user_id INTEGER NOT NULL,
    assigned_to INTEGER,
    category TEXT NOT NULL,
    priority TEXT CHECK (priority IN ('low', 'normal', 'high', 'urgent')) DEFAULT 'normal',
    status TEXT CHECK (status IN ('open', 'in_progress', 'pending', 'resolved', 'closed')) DEFAULT 'open',
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    resolution TEXT,
    first_response_at DATETIME,
    resolved_at DATETIME,
    closed_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (assigned_to) REFERENCES users(id)
);

-- Support ticket messages
CREATE TABLE IF NOT EXISTS support_ticket_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    is_internal BOOLEAN DEFAULT 0,
    attachment_url TEXT,
    attachment_key TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id)
);

-- =====================================
-- INDEXES FOR PERFORMANCE
-- =====================================

-- User indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_uuid ON users(uuid);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_is_deleted ON users(is_deleted);

-- Pet indexes
CREATE INDEX IF NOT EXISTS idx_pets_user_id ON pets(user_id);
CREATE INDEX IF NOT EXISTS idx_pets_status ON pets(status);
CREATE INDEX IF NOT EXISTS idx_pets_species ON pets(species);
CREATE INDEX IF NOT EXISTS idx_pets_breed ON pets(breed);
CREATE INDEX IF NOT EXISTS idx_pets_price ON pets(price);
CREATE INDEX IF NOT EXISTS idx_pets_featured ON pets(is_featured);
CREATE INDEX IF NOT EXISTS idx_pets_created_at ON pets(created_at);

-- Transaction indexes
CREATE INDEX IF NOT EXISTS idx_transactions_buyer_id ON transactions(buyer_id);
CREATE INDEX IF NOT EXISTS idx_transactions_seller_id ON transactions(seller_id);
CREATE INDEX IF NOT EXISTS idx_transactions_pet_id ON transactions(pet_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);

-- Message indexes
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_pet_id ON messages(pet_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);

-- Chat indexes
CREATE INDEX IF NOT EXISTS idx_chat_messages_room_id ON chat_messages(room_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON chat_messages(created_at);
CREATE INDEX IF NOT EXISTS idx_websocket_rooms_room_id ON websocket_rooms(room_id);
CREATE INDEX IF NOT EXISTS idx_websocket_rooms_user_id ON websocket_rooms(user_id);

-- Version control indexes
CREATE INDEX IF NOT EXISTS idx_user_versions_user_id ON user_versions(user_id);

-- Support indexes
CREATE INDEX IF NOT EXISTS idx_support_tickets_user_id ON support_tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_assigned_to ON support_tickets(assigned_to);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);

-- =====================================
-- INITIAL SYSTEM SETTINGS
-- =====================================

-- Global version settings
INSERT OR REPLACE INTO system_settings (key, value, description, category) VALUES
('Version_Pet', '0.001', 'Version của dữ liệu pet (global - affects all users)', 'version'),
('maintenance_mode', '0', 'Chế độ bảo trì hệ thống', 'system'),
('max_pet_images', '5', 'Số lượng ảnh tối đa cho mỗi pet', 'pets'),
('chat_cleanup_minutes', '5', 'Số phút để cleanup chat sessions', 'chat'),
('support_auto_assign', '1', 'Tự động assign support tickets', 'support'),
('commission_rate', '5.0', 'Tỷ lệ hoa hồng (%)', 'payment'),
('min_escrow_amount', '100000', 'Số tiền escrow tối thiểu (VND)', 'payment');

-- =====================================
-- VERSION CONTROL TRIGGERS
-- =====================================

-- Global pet version triggers
CREATE TRIGGER IF NOT EXISTS update_pet_version_global
    AFTER INSERT ON pets 
    BEGIN 
        UPDATE system_settings SET 
            value = printf('%.3f', CAST(value AS REAL) + 0.001),
            updated_at = CURRENT_TIMESTAMP 
        WHERE key = 'Version_Pet';
    END;

CREATE TRIGGER IF NOT EXISTS update_pet_version_global_on_update
    AFTER UPDATE ON pets 
    BEGIN 
        UPDATE system_settings SET 
            value = printf('%.3f', CAST(value AS REAL) + 0.001),
            updated_at = CURRENT_TIMESTAMP 
        WHERE key = 'Version_Pet';
    END;

CREATE TRIGGER IF NOT EXISTS update_pet_version_global_on_delete
    AFTER DELETE ON pets 
    BEGIN 
        UPDATE system_settings SET 
            value = printf('%.3f', CAST(value AS REAL) + 0.001),
            updated_at = CURRENT_TIMESTAMP 
        WHERE key = 'Version_Pet';
    END;

-- Pet images also affect global pet version
CREATE TRIGGER IF NOT EXISTS update_pet_images_version_global
    AFTER INSERT ON pet_images 
    BEGIN 
        UPDATE system_settings SET 
            value = printf('%.3f', CAST(value AS REAL) + 0.001),
            updated_at = CURRENT_TIMESTAMP 
        WHERE key = 'Version_Pet';
    END;

-- Per-user version triggers
CREATE TRIGGER IF NOT EXISTS update_user_version_personal
    AFTER UPDATE ON users 
    BEGIN 
        INSERT OR REPLACE INTO user_versions (user_id, version_user, updated_at)
        VALUES (
            NEW.id,
            COALESCE((SELECT version_user FROM user_versions WHERE user_id = NEW.id), 0.000) + 0.001,
            CURRENT_TIMESTAMP
        );
    END;

CREATE TRIGGER IF NOT EXISTS update_transaction_version_personal
    AFTER INSERT ON transactions 
    BEGIN 
        -- Update version for buyer
        INSERT OR REPLACE INTO user_versions (user_id, version_transaction, updated_at)
        VALUES (
            NEW.buyer_id,
            COALESCE((SELECT version_transaction FROM user_versions WHERE user_id = NEW.buyer_id), 0.000) + 0.001,
            CURRENT_TIMESTAMP
        );
        
        -- Update version for seller  
        INSERT OR REPLACE INTO user_versions (user_id, version_transaction, updated_at)
        VALUES (
            NEW.seller_id,
            COALESCE((SELECT version_transaction FROM user_versions WHERE user_id = NEW.seller_id), 0.000) + 0.001,
            CURRENT_TIMESTAMP
        );
    END;

CREATE TRIGGER IF NOT EXISTS update_message_version_personal
    AFTER INSERT ON messages 
    BEGIN 
        -- Update version for sender
        INSERT OR REPLACE INTO user_versions (user_id, version_message, updated_at)
        VALUES (
            NEW.sender_id,
            COALESCE((SELECT version_message FROM user_versions WHERE user_id = NEW.sender_id), 0.000) + 0.001,
            CURRENT_TIMESTAMP
        );
        
        -- Update version for receiver
        INSERT OR REPLACE INTO user_versions (user_id, version_message, updated_at)
        VALUES (
            NEW.receiver_id,
            COALESCE((SELECT version_message FROM user_versions WHERE user_id = NEW.receiver_id), 0.000) + 0.001,
            CURRENT_TIMESTAMP
        );
    END;

CREATE TRIGGER IF NOT EXISTS update_favorite_version_personal
    AFTER INSERT ON favorites 
    BEGIN 
        INSERT OR REPLACE INTO user_versions (user_id, version_favorite, updated_at)
        VALUES (
            NEW.user_id,
            COALESCE((SELECT version_favorite FROM user_versions WHERE user_id = NEW.user_id), 0.000) + 0.001,
            CURRENT_TIMESTAMP
        );
    END;

CREATE TRIGGER IF NOT EXISTS update_favorite_version_personal_on_delete
    AFTER DELETE ON favorites 
    BEGIN 
        INSERT OR REPLACE INTO user_versions (user_id, version_favorite, updated_at)
        VALUES (
            OLD.user_id,
            COALESCE((SELECT version_favorite FROM user_versions WHERE user_id = OLD.user_id), 0.000) + 0.001,
            CURRENT_TIMESTAMP
        );
    END;

CREATE TRIGGER IF NOT EXISTS update_wallet_version_personal
    AFTER INSERT ON wallet_transactions 
    BEGIN 
        INSERT OR REPLACE INTO user_versions (user_id, version_wallet, updated_at)
        VALUES (
            NEW.user_id,
            COALESCE((SELECT version_wallet FROM user_versions WHERE user_id = NEW.user_id), 0.000) + 0.001,
            CURRENT_TIMESTAMP
        );
    END;

-- Auto-create user versions when new user is created
CREATE TRIGGER IF NOT EXISTS create_user_versions_on_user_insert
    AFTER INSERT ON users 
    BEGIN 
        INSERT OR IGNORE INTO user_versions (user_id) VALUES (NEW.id);
    END;

-- =====================================
-- CHAT CLEANUP TRIGGERS
-- =====================================

-- Auto-cleanup expired websocket messages
CREATE TRIGGER IF NOT EXISTS cleanup_expired_websocket_messages
    AFTER INSERT ON websocket_messages
    BEGIN
        DELETE FROM websocket_messages 
        WHERE expires_at < datetime('now');
    END;

-- Mark rooms for cleanup when inactive
CREATE TRIGGER IF NOT EXISTS mark_inactive_rooms_for_cleanup
    AFTER UPDATE ON websocket_rooms
    WHEN NEW.last_activity < datetime('now', '-5 minutes') 
    AND OLD.cleanup_pending = 0
    BEGIN
        UPDATE websocket_rooms 
        SET cleanup_pending = 1 
        WHERE id = NEW.id;
    END;

-- =====================================
-- HELPER VIEWS
-- =====================================

-- View to get all versions for a user
CREATE VIEW IF NOT EXISTS user_all_versions AS
SELECT 
    uv.user_id,
    uv.version_user,
    uv.version_transaction,
    uv.version_message,
    uv.version_favorite,
    uv.version_wallet,
    (SELECT value FROM system_settings WHERE key = 'Version_Pet') as version_pet,
    uv.updated_at
FROM user_versions uv;

-- Active chat rooms view
CREATE VIEW IF NOT EXISTS active_chat_rooms AS
SELECT 
    wr.room_id,
    wr.room_type,
    wr.user_id,
    wr.support_id,
    wr.last_activity,
    COUNT(wm.id) as message_count,
    u.name as user_name,
    s.name as support_name
FROM websocket_rooms wr
LEFT JOIN websocket_messages wm ON wr.room_id = wm.room_id
LEFT JOIN users u ON wr.user_id = u.id
LEFT JOIN users s ON wr.support_id = s.id
WHERE wr.status = 'active'
GROUP BY wr.room_id;

-- Recent chat history view
CREATE VIEW IF NOT EXISTS room_message_history AS
SELECT 
    wm.*,
    ROW_NUMBER() OVER (PARTITION BY wm.room_id ORDER BY wm.created_at DESC) as message_order
FROM websocket_messages wm
WHERE wm.created_at > datetime('now', '-1 day');

-- =====================================
-- DEPLOYMENT COMPLETE
-- =====================================

-- Initialize user_versions for any existing users
INSERT OR IGNORE INTO user_versions (user_id)
SELECT id FROM users;

-- Set initial global versions
UPDATE system_settings SET updated_at = CURRENT_TIMESTAMP WHERE key LIKE 'Version_%';

-- =====================================
-- SUPPORT PORTAL EXTENSION
-- =====================================

-- Conversations table for chat and support
CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    user1_id INTEGER NOT NULL,
    user2_id INTEGER NOT NULL,
    type TEXT DEFAULT 'direct' CHECK (type IN ('direct', 'support', 'group')),
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'archived', 'blocked')),
    priority TEXT DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    category TEXT DEFAULT 'general',
    assigned_to INTEGER,
    resolved_at DATETIME,
    resolution_time INTEGER, -- in minutes
    last_message_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user1_id) REFERENCES users(id),
    FOREIGN KEY (user2_id) REFERENCES users(id),
    FOREIGN KEY (assigned_to) REFERENCES users(id),
    UNIQUE(user1_id, user2_id, type)
);

-- Reviews and Ratings table
CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    reviewer_id INTEGER NOT NULL,
    reviewee_id INTEGER NOT NULL,
    pet_id INTEGER,
    transaction_id INTEGER,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title TEXT,
    comment TEXT,
    response TEXT, -- Seller response
    response_at DATETIME,
    is_verified BOOLEAN DEFAULT 0,
    is_featured BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (reviewer_id) REFERENCES users(id),
    FOREIGN KEY (reviewee_id) REFERENCES users(id),
    FOREIGN KEY (pet_id) REFERENCES pets(id),
    FOREIGN KEY (transaction_id) REFERENCES transactions(id),
    UNIQUE(reviewer_id, reviewee_id, transaction_id)
);

-- Notifications table
CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('message', 'transaction', 'pet_update', 'review', 'system', 'marketing')),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    data TEXT, -- JSON data
    is_read BOOLEAN DEFAULT 0,
    is_sent BOOLEAN DEFAULT 0,
    priority TEXT DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    scheduled_at DATETIME,
    sent_at DATETIME,
    read_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Categories table for pets
CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    icon TEXT,
    parent_id INTEGER,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_id) REFERENCES categories(id)
);

-- Cart table for shopping cart
CREATE TABLE IF NOT EXISTS cart (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    pet_id INTEGER NOT NULL,
    quantity INTEGER DEFAULT 1,
    added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (pet_id) REFERENCES pets(id),
    UNIQUE(user_id, pet_id)
);

-- Knowledge Base Articles
CREATE TABLE IF NOT EXISTS knowledge_base (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('account', 'pets', 'payment', 'safety', 'technical', 'other')),
    tags TEXT, -- Comma-separated tags
    author_id INTEGER NOT NULL,
    views INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    is_featured BOOLEAN DEFAULT 0,
    sort_order INTEGER DEFAULT 0,
    meta_description TEXT,
    slug TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (author_id) REFERENCES users(id)
);

-- Admin Actions Log for Support Portal
CREATE TABLE IF NOT EXISTS admin_actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    admin_id INTEGER NOT NULL,
    target_user_id INTEGER,
    target_pet_id INTEGER,
    target_conversation_id INTEGER,
    action TEXT NOT NULL, -- 'ban', 'unban', 'verify', 'suspend', 'activate', 'delete', etc.
    reason TEXT,
    old_values TEXT, -- JSON of old values
    new_values TEXT, -- JSON of new values
    ip_address TEXT,
    user_agent TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (admin_id) REFERENCES users(id),
    FOREIGN KEY (target_user_id) REFERENCES users(id),
    FOREIGN KEY (target_pet_id) REFERENCES pets(id),
    FOREIGN KEY (target_conversation_id) REFERENCES conversations(id)
);

-- Support Settings for Agents
CREATE TABLE IF NOT EXISTS support_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    default_status TEXT DEFAULT 'available' CHECK (default_status IN ('available', 'busy', 'away', 'offline')),
    max_concurrent_chats INTEGER DEFAULT 5,
    sound_notifications BOOLEAN DEFAULT 1,
    welcome_message TEXT DEFAULT 'Xin chào! Cảm ơn bạn đã liên hệ với HiPet. Tôi có thể giúp gì cho bạn?',
    away_message TEXT DEFAULT 'Hiện tại tôi đang vắng mặt. Vui lòng để lại tin nhắn và tôi sẽ phản hồi sớm nhất có thể.',
    auto_welcome BOOLEAN DEFAULT 1,
    ticket_notifications BOOLEAN DEFAULT 1,
    chat_notifications BOOLEAN DEFAULT 1,
    daily_report_email BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Conversation Ratings for Support Quality
CREATE TABLE IF NOT EXISTS conversation_ratings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    conversation_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    support_agent_id INTEGER,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (support_agent_id) REFERENCES users(id),
    UNIQUE(conversation_id, user_id)
);

-- System Logs for Monitoring
CREATE TABLE IF NOT EXISTS system_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    level TEXT NOT NULL CHECK (level IN ('debug', 'info', 'warn', 'error', 'fatal')),
    message TEXT NOT NULL,
    context TEXT, -- JSON context data
    user_id INTEGER,
    ip_address TEXT,
    user_agent TEXT,
    request_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Support Agent Activity Tracking
CREATE TABLE IF NOT EXISTS support_activity (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    agent_id INTEGER NOT NULL,
    activity_type TEXT NOT NULL, -- 'login', 'logout', 'status_change', 'ticket_handled', 'chat_started', 'chat_ended'
    details TEXT, -- JSON details
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (agent_id) REFERENCES users(id)
);

-- Support Portal Statistics Cache
CREATE TABLE IF NOT EXISTS support_stats_cache (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    metric_key TEXT NOT NULL UNIQUE,
    metric_value TEXT NOT NULL, -- JSON value
    calculated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Quick Response Templates for Support
CREATE TABLE IF NOT EXISTS quick_responses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT NOT NULL,
    language TEXT DEFAULT 'vi',
    usage_count INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    created_by INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- Support Portal Indexes for Performance
CREATE INDEX IF NOT EXISTS idx_conversations_user1 ON conversations(user1_id);
CREATE INDEX IF NOT EXISTS idx_conversations_user2 ON conversations(user2_id);
CREATE INDEX IF NOT EXISTS idx_conversations_type ON conversations(type);
CREATE INDEX IF NOT EXISTS idx_conversations_status ON conversations(status);
CREATE INDEX IF NOT EXISTS idx_conversations_assigned ON conversations(assigned_to);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewer ON reviews(reviewer_id);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewee ON reviews(reviewee_id);
CREATE INDEX IF NOT EXISTS idx_reviews_pet ON reviews(pet_id);
CREATE INDEX IF NOT EXISTS idx_reviews_transaction ON reviews(transaction_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_active ON categories(is_active);
CREATE INDEX IF NOT EXISTS idx_cart_user ON cart(user_id);
CREATE INDEX IF NOT EXISTS idx_cart_pet ON cart(pet_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_base_category ON knowledge_base(category);
CREATE INDEX IF NOT EXISTS idx_knowledge_base_active ON knowledge_base(is_active);
CREATE INDEX IF NOT EXISTS idx_admin_actions_admin ON admin_actions(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_actions_target_user ON admin_actions(target_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_actions_created ON admin_actions(created_at);
CREATE INDEX IF NOT EXISTS idx_conversation_ratings_conversation ON conversation_ratings(conversation_id);
CREATE INDEX IF NOT EXISTS idx_conversation_ratings_agent ON conversation_ratings(support_agent_id);
CREATE INDEX IF NOT EXISTS idx_system_logs_level ON system_logs(level);
CREATE INDEX IF NOT EXISTS idx_system_logs_created ON system_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_support_activity_agent ON support_activity(agent_id);
CREATE INDEX IF NOT EXISTS idx_support_activity_type ON support_activity(activity_type);
CREATE INDEX IF NOT EXISTS idx_quick_responses_category ON quick_responses(category);

-- Insert default categories
INSERT OR IGNORE INTO categories (name, slug, description, icon) VALUES
('Chó cảnh', 'cho-canh', 'Các giống chó cảnh phổ biến', 'fas fa-dog'),
('Mèo cảnh', 'meo-canh', 'Các giống mèo cảnh dễ thương', 'fas fa-cat'),
('Chim cảnh', 'chim-canh', 'Các loài chim cảnh xinh đẹp', 'fas fa-dove'),
('Thú nhỏ', 'thu-nho', 'Hamster, thỏ, chuột lang và các thú nhỏ khác', 'fas fa-paw'),
('Cá cảnh', 'ca-canh', 'Cá cảnh nước ngọt và nước mặn', 'fas fa-fish'),
('Bò sát', 'bo-sat', 'Rùa, thằn lằn, rắn cảnh', 'fas fa-dragon'),
('Phụ kiện', 'phu-kien', 'Đồ dùng, thức ăn cho thú cưng', 'fas fa-bone');

-- Insert default knowledge base articles
INSERT OR IGNORE INTO knowledge_base (title, content, category, author_id, is_featured) VALUES
('Cách đăng ký tài khoản HiPet', 'Để đăng ký tài khoản HiPet, bạn cần: 1. Truy cập trang chủ HiPet 2. Nhấp vào nút "Đăng ký" 3. Điền thông tin cần thiết 4. Xác nhận email 5. Hoàn tất đăng ký', 'account', 1, 1),
('Hướng dẫn đăng bán thú cưng', 'Để đăng bán thú cưng trên HiPet: 1. Đăng nhập vào tài khoản 2. Nhấp "Đăng tin" 3. Điền thông tin thú cưng 4. Tải lên hình ảnh 5. Đặt giá và mô tả 6. Đăng tin', 'pets', 1, 1),
('Cách nạp tiền vào tài khoản', 'HiPet hỗ trợ nhiều phương thức nạp tiền: 1. Chuyển khoản ngân hàng 2. Ví điện tử (MoMo, ZaloPay) 3. Thẻ ATM/Credit Card 4. Tại cửa hàng tiện lợi', 'payment', 1, 1),
('Tips giao dịch an toàn', 'Để giao dịch an toàn trên HiPet: 1. Kiểm tra thông tin người bán 2. Gặp mặt tại nơi công cộng 3. Kiểm tra thú cưng kỹ lưỡng 4. Sử dụng dịch vụ ký gửi của HiPet', 'safety', 1, 1);

-- Insert default quick responses
INSERT OR IGNORE INTO quick_responses (title, content, category, created_by) VALUES
('Chào hỏi', 'Xin chào! Cảm ơn bạn đã liên hệ với HiPet. Tôi có thể giúp gì cho bạn?', 'greeting', 1),
('Đang kiểm tra', 'Vui lòng đợi một chút, tôi sẽ kiểm tra thông tin cho bạn.', 'information', 1),
('Cảm ơn', 'Cảm ơn bạn đã liên hệ với chúng tôi. Chúc bạn có trải nghiệm tuyệt vời với HiPet!', 'closing', 1),
('Chuyển chuyên gia', 'Tôi sẽ chuyển bạn đến chuyên gia để được hỗ trợ tốt hơn. Vui lòng đợi một chút.', 'escalation', 1),
('Hướng dẫn đăng ký', 'Để đăng ký tài khoản, bạn có thể truy cập trang chủ và nhấp vào nút "Đăng ký" ở góc trên cùng bên phải.', 'account', 1);

-- =====================================
-- SUPPORT CHAT TABLES (DEDICATED)
-- =====================================

-- Support Rooms for Real-time Chat (separate from general websocket_rooms)
CREATE TABLE IF NOT EXISTS support_rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id TEXT UNIQUE NOT NULL,
    user_id TEXT NOT NULL,
    user_name TEXT NOT NULL,
    user_email TEXT,
    is_guest BOOLEAN DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    assigned_agent_id INTEGER,
    last_message TEXT,
    last_activity DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    closed_at DATETIME,
    FOREIGN KEY (assigned_agent_id) REFERENCES users(id)
);

-- Support Messages for Real-time Chat (separate from websocket_messages)
CREATE TABLE IF NOT EXISTS support_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    sender_type TEXT NOT NULL CHECK (sender_type IN ('user', 'agent', 'system')),
    content TEXT NOT NULL,
    message_type TEXT DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'file', 'system')),
    timestamp DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (room_id) REFERENCES support_rooms(room_id)
);

-- Indexes for Support Tables
CREATE INDEX IF NOT EXISTS idx_support_rooms_user_id ON support_rooms(user_id);
CREATE INDEX IF NOT EXISTS idx_support_rooms_active ON support_rooms(is_active);
CREATE INDEX IF NOT EXISTS idx_support_rooms_activity ON support_rooms(last_activity);
CREATE INDEX IF NOT EXISTS idx_support_messages_room ON support_messages(room_id);
CREATE INDEX IF NOT EXISTS idx_support_messages_timestamp ON support_messages(timestamp);
CREATE INDEX IF NOT EXISTS idx_support_messages_sender ON support_messages(sender_id);