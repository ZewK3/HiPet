# HƯỚNG DẪN GHÉP CÁC MODULE WORKER
**HiPet Backend - Modular Architecture**

## 📁 CẤU TRÚC THƯ MỤC

```
backend/
├── worker-new.js                    # ✅ Entry point chính
├── modules/
│   ├── utils/                       # ✅ Utilities
│   │   ├── globals.js               # Environment variables
│   │   ├── cors.js                  # CORS headers
│   │   ├── jwt.js                   # JWT tokens
│   │   ├── password.js              # Password hashing
│   │   └── responses.js             # Response helpers
│   ├── middleware/                  # ✅ Middleware
│   │   └── maintenance.js           # Maintenance mode check
│   └── routes/                      # ✅ Route handlers (13 files)
│       ├── auth.js                  # Đăng nhập, đăng ký, verify
│       ├── pets.js                  # Quản lý thú cưng (aggregator)
│       ├── pets-get.js              # GET endpoints (list, detail, featured)
│       ├── pets-mutations.js        # POST/PUT/DELETE (create, update, delete)
│       ├── users.js                 # User profiles, top sellers
│       ├── chat.js                  # Unified chat system
│       ├── wallet.js                # Wallet operations
│       ├── transactions.js          # Buy/sell orders
│       ├── favorites.js             # User favorites
│       ├── reviews.js               # Ratings & reviews
│       ├── notifications.js         # User notifications
│       ├── support.js               # Support tickets
│       ├── admin.js                 # Admin panel
│       ├── upload.js                # File uploads (R2)
│       └── system.js                # Health check, status
├── wrangler.toml                    # Wrangler config
└── schema-v3-optimized.sql          # Database schema (UUID-based)
```

## 🚀 CÁC BƯỚC DEPLOY

### Bước 1: Kiểm tra các file đã tồn tại

Đảm bảo bạn đã có tất cả các file trên trong thư mục `backend/`.

```powershell
# Kiểm tra cấu trúc
tree /F backend
```

### Bước 2: Cập nhật wrangler.toml

Đảm bảo `wrangler.toml` có cấu hình đúng:

```toml
name = "hipet-api"
main = "worker-new.js"
compatibility_date = "2024-01-01"

[[d1_databases]]
binding = "DB"
database_name = "hipet-db"
database_id = "YOUR_D1_DATABASE_ID"

[[r2_buckets]]
binding = "BUCKET"
bucket_name = "hipet-storage"

[vars]
JWT_SECRET = "YOUR_SECRET_KEY_HERE"
```

**Cập nhật:**
- `database_id`: ID của D1 database
- `JWT_SECRET`: Secret key cho JWT

### Bước 3: Deploy database schema

```powershell
# Tạo D1 database (nếu chưa có)
npx wrangler d1 create hipet-db

# Import schema
npx wrangler d1 execute hipet-db --file=schema-v3-optimized.sql
```

### Bước 4: Tạo R2 bucket

```powershell
# Tạo R2 bucket cho storage
npx wrangler r2 bucket create hipet-storage
```

### Bước 5: Deploy Worker

```powershell
# Deploy
npx wrangler deploy

# Hoặc deploy với môi trường cụ thể
npx wrangler deploy --env production
```

### Bước 6: Test endpoints

```powershell
# Health check
curl https://api.zewk.fun/api/system/health

# Register
curl -X POST https://api.zewk.fun/api/auth/register `
  -H "Content-Type: application/json" `
  -d '{\"name\":\"Test User\",\"email\":\"test@example.com\",\"password\":\"123456\"}'

# Login
curl -X POST https://api.zewk.fun/api/auth/login `
  -H "Content-Type: application/json" `
  -d '{\"email\":\"test@example.com\",\"password\":\"123456\"}'
```

## 📝 DANH SÁCH ENDPOINTS

### Authentication (auth.js)
- `POST /api/auth/login` - Đăng nhập
- `POST /api/auth/register` - Đăng ký
- `POST /api/auth/verify` - Verify JWT token
- `POST /api/auth/logout` - Đăng xuất

### Pets (pets.js, pets-get.js, pets-mutations.js)
- `GET /api/pets` - List pets (filters: species, price, location, search)
- `GET /api/pets/featured` - Featured pets
- `GET /api/pets/recent` - Recent pets
- `GET /api/pets/:uuid` - Pet detail
- `GET /api/pets/:uuid/images` - Pet images
- `POST /api/pets` - Create pet (Auth)
- `PUT /api/pets/:uuid` - Update pet (Auth, Owner)
- `DELETE /api/pets/:uuid` - Delete pet (Auth, Owner)
- `POST /api/pets/:uuid/favorite` - Toggle favorite (Auth)
- `POST /api/pets/:uuid/view` - Increment view count

### Users (users.js)
- `GET /api/users/:uuid` - User profile
- `GET /api/users/:uuid/pets` - User's pets
- `GET /api/users/top-sellers` - Top sellers
- `PUT /api/users/:uuid` - Update profile (Auth, Owner)

### Chat (chat.js)
- `GET /api/chat/rooms` - List chat rooms (Auth)
- `GET /api/chat/rooms/:room_id/messages` - Get messages (Auth)
- `POST /api/chat/rooms` - Create room (Auth)
- `POST /api/chat/rooms/:room_id/messages` - Send message (Auth)
- `POST /api/chat/rooms/:room_id/read` - Mark as read (Auth)
- `GET /api/chat/conversations/find` - Find conversation (Auth)
- `GET /api/chat/search` - Search conversations (Auth)

### Wallet (wallet.js)
- `GET /api/wallet/balance` - Get balance (Auth)
- `GET /api/wallet/transactions` - Get transactions (Auth)
- `POST /api/wallet/deposit` - Deposit money (Auth)
- `POST /api/wallet/withdraw` - Withdraw money (Auth)
- `POST /api/wallet/transfer` - Transfer money (Auth)

### Transactions (transactions.js)
- `GET /api/transactions` - Get transactions (Auth)
- `GET /api/transactions/:uuid` - Get transaction detail
- `POST /api/transactions` - Create transaction (Auth, Buy pet)
- `POST /api/transactions/:uuid/complete` - Complete transaction (Auth, Seller)
- `POST /api/transactions/:uuid/cancel` - Cancel transaction (Auth)

### Favorites (favorites.js)
- `GET /api/favorites` - Get favorites (Auth)

### Reviews (reviews.js)
- `GET /api/reviews` - Get reviews (query: pet_uuid or seller_uuid)
- `POST /api/reviews` - Create review (Auth)

### Notifications (notifications.js)
- `GET /api/notifications` - Get notifications (Auth)
- `GET /api/notifications/unread-count` - Get unread count (Auth)
- `POST /api/notifications/:uuid/read` - Mark as read (Auth)
- `POST /api/notifications/read-all` - Mark all as read (Auth)
- `DELETE /api/notifications/:uuid` - Delete notification (Auth)

### Support (support.js)
- `GET /api/support` - Get tickets (Auth)
- `GET /api/support/:uuid` - Get ticket detail (Auth)
- `POST /api/support` - Create ticket (Auth)
- `PUT /api/support/:uuid` - Update ticket (Admin)
- `POST /api/support/:uuid/close` - Close ticket (Auth, Owner or Admin)

### Admin (admin.js)
- `GET /api/admin/stats` - System stats (Admin)
- `GET /api/admin/users` - All users (Admin)
- `GET /api/admin/pets` - All pets (Admin)
- `GET /api/admin/transactions` - All transactions (Admin)
- `POST /api/admin/maintenance` - Set maintenance mode (Admin)
- `PUT /api/admin/users/:uuid` - Update user (Admin)
- `DELETE /api/admin/pets/:uuid` - Delete pet (Admin)
- `DELETE /api/admin/users/:uuid` - Delete user (Admin)

### Upload (upload.js)
- `POST /api/upload/avatar` - Upload avatar (Auth)
- `POST /api/upload/pet-image` - Upload pet image (Auth)
- `DELETE /api/upload/pet-image/:uuid` - Delete pet image (Auth, Owner)

### System (system.js)
- `GET /api/system/health` - Health check
- `GET /api/system/status` - System status

## 🔧 TROUBLESHOOTING

### Lỗi "Module not found"
- Đảm bảo tất cả import paths đúng (relative paths)
- Kiểm tra cấu trúc thư mục

### Lỗi "Database not found"
- Kiểm tra `database_id` trong `wrangler.toml`
- Chạy `npx wrangler d1 list` để xem các database

### Lỗi "R2 bucket not found"
- Kiểm tra `bucket_name` trong `wrangler.toml`
- Chạy `npx wrangler r2 bucket list` để xem các buckets

### Lỗi CORS
- Đảm bảo `cors.js` được import đúng
- Kiểm tra origin trong CORS headers

### Lỗi JWT
- Đảm bảo `JWT_SECRET` đã được set trong `wrangler.toml`
- JWT expiration mặc định là 7 ngày

## 📊 THỐNG KÊ

- **Tổng số files**: 20 files
- **Lines of Code**: ~3,500 lines
- **Routes**: 13 route modules
- **Endpoints**: 51 endpoints
- **Database**: D1 (SQLite) with UUID primary keys
- **Storage**: R2 for images
- **Auth**: JWT tokens (Bearer)

## ✅ CHECKLIST DEPLOY

- [ ] Đã có tất cả 20 files
- [ ] `wrangler.toml` đã cấu hình đúng
- [ ] D1 database đã tạo và import schema
- [ ] R2 bucket đã tạo
- [ ] JWT_SECRET đã set
- [ ] Deploy thành công (`npx wrangler deploy`)
- [ ] Test health check endpoint
- [ ] Test auth endpoints (register, login)
- [ ] Test các endpoints khác

## 📞 HỖ TRỢ

Nếu gặp vấn đề:
1. Kiểm tra logs: `npx wrangler tail`
2. Xem database: `npx wrangler d1 execute hipet-db --command "SELECT * FROM users LIMIT 5"`
3. Test local: `npx wrangler dev`

---
**Version**: 3.0.0  
**Last Updated**: 2024  
**Architecture**: Modular Cloudflare Workers + D1 + R2
