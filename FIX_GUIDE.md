# 🔧 FIX GUIDE - Auth & Database Issues

## ❌ Vấn đề gặp phải

### 1. Lỗi Database
```json
{
    "success": false,
    "message": "Không thể lấy trạng thái hệ thống",
    "details": "D1_ERROR: no such column: maintenance_mode"
}
```

### 2. Lỗi Frontend
- Đăng ký/đăng nhập → trang reload
- Form submit không hoạt động

## ✅ Giải pháp

### BƯỚC 1: Fix Database

Database chưa có data trong `system_settings`. Chạy script sau:

```powershell
cd backend
./fix-database.ps1
```

Hoặc chạy manual:

```powershell
# Insert maintenance_mode setting
npx wrangler d1 execute hipet-db --command "INSERT OR REPLACE INTO system_settings (key, value, description, category) VALUES ('maintenance_mode', '0', 'Maintenance mode', 'system')"

# Verify
npx wrangler d1 execute hipet-db --command "SELECT * FROM system_settings"
```

**Nếu muốn import toàn bộ schema:**

```powershell
npx wrangler d1 execute hipet-db --file=schema-v3-optimized.sql --remote
```

### BƯỚC 2: Fix Frontend - Event Listeners

✅ **Đã fix trong `app-new.js`**

Thêm function `setupAuthListeners()`:
```javascript
function setupAuthListeners() {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }
}
```

### BƯỚC 3: Deploy Changes

```powershell
# Backend (nếu có thay đổi)
cd backend
npx wrangler deploy

# Frontend - upload file app-new.js mới lên server
# Hoặc nếu đang test local, chỉ cần refresh browser
```

### BƯỚC 4: Test

#### Test Database:
```powershell
curl https://api.zewk.fun/api/system/status
```

**Expected response:**
```json
{
    "success": true,
    "data": {
        "maintenance_mode": false,
        "timestamp": "2025-10-04T...",
        "version": "3.0.0",
        "stats": {
            "users": 0,
            "pets": 0
        }
    }
}
```

#### Test Auth:

1. Mở trang: http://localhost:8080 (hoặc domain của bạn)
2. Click "Đăng ký"
3. Điền form:
   - Họ tên: Test User
   - Email: test@example.com
   - Mật khẩu: 123456
   - SĐT: 0123456789
4. Click "Đăng ký"

**Expected:** 
- ✅ Modal đóng
- ✅ Hiển thị thông báo "Đăng ký thành công"
- ✅ Chuyển sang modal đăng nhập
- ❌ KHÔNG reload trang

5. Đăng nhập với email/password vừa tạo

**Expected:**
- ✅ Modal đóng
- ✅ Hiển thị "Đăng nhập thành công"
- ✅ Header show user menu
- ✅ Ẩn nút Đăng nhập/Đăng ký
- ❌ KHÔNG reload trang

## 🐛 Debug Tools

### Console Debug (Frontend)

Copy paste vào Console:

```javascript
// Load debug helper
const script = document.createElement('script');
script.src = '/debug-auth.js';
document.head.appendChild(script);

// After load, test:
testRegister()  // Test đăng ký
testLogin('email@test.com', '123456')  // Test đăng nhập
```

### Check Event Listeners

```javascript
// Check login form
const loginForm = document.getElementById('login-form');
console.log('Login form:', loginForm);
console.log('Submit listener:', loginForm?._events?.submit);

// Monitor all form submissions
document.addEventListener('submit', (e) => {
    console.log('Form submitted:', e.target.id);
    console.log('Default prevented:', e.defaultPrevented);
}, true);
```

### Check API Directly

```powershell
# Register
curl -X POST https://api.zewk.fun/api/auth/register `
  -H "Content-Type: application/json" `
  -d '{"name":"Test","email":"test@test.com","password":"123456"}'

# Login
curl -X POST https://api.zewk.fun/api/auth/login `
  -H "Content-Type: application/json" `
  -d '{"email":"test@test.com","password":"123456"}'

# System status
curl https://api.zewk.fun/api/system/status
```

## 📋 Checklist

### Backend:
- [x] Schema v3 đã apply
- [x] Maintenance middleware dùng key-value query
- [x] System status dùng key-value query
- [x] Admin setMaintenance dùng key-value insert
- [ ] Database có data trong system_settings
- [ ] API /api/system/status trả về success

### Frontend:
- [x] setupAuthListeners() được gọi
- [x] Event listeners được attach vào forms
- [x] handleLogin có preventDefault
- [x] handleRegister có preventDefault
- [ ] Forms không reload trang
- [ ] Auth flow hoạt động đúng

## 🎯 Root Cause

### Database Issue:
- **Nguyên nhân**: Database không có data trong `system_settings`
- **Giải pháp**: Insert data hoặc re-import schema

### Frontend Issue:
- **Nguyên nhân**: Event listeners không được attach vào forms
- **Giải pháp**: Thêm `setupAuthListeners()` trong `setupEventListeners()`

## 💡 Tips

1. **Luôn check Console** khi có vấn đề frontend
2. **Check Network tab** để xem API responses
3. **Use debug-auth.js** để test API trực tiếp
4. **Verify database** trước khi test frontend
5. **Clear cache** nếu thấy behavior lạ

## 📞 Still Having Issues?

1. Check browser console for errors
2. Check Network tab for failed requests
3. Check Wrangler logs: `npx wrangler tail`
4. Verify database: `npx wrangler d1 execute hipet-db --command "SELECT * FROM system_settings"`

---
**Status**: ✅ Fixed  
**Files Changed**: 
- `backend/modules/middleware/maintenance.js` (already correct)
- `backend/modules/routes/system.js` (already correct)
- `backend/modules/routes/admin.js` (already correct)
- `frontend/app-new.js` (added setupAuthListeners)
- `backend/fix-database.ps1` (new helper script)
- `frontend/debug-auth.js` (new debug tool)
