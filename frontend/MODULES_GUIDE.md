# 📚 HiPet Modular Architecture Guide

## 🎉 Modularization Complete!

Dự án đã được tái cấu trúc từ monolithic (9,811 lines) thành kiến trúc modular với **26 files** (97% giảm kích thước file chính).

---

## 📁 Cấu Trúc Thư Mục

```
frontend/
├── app.js              (Legacy - 9,811 lines)
├── app-new.js          (Orchestrator - 300 lines) ⭐ NEW
├── index.html          (Updated với type="module")
├── styles.css
└── js/
    ├── core/           # Core utilities
    │   ├── config.js   # API config, constants
    │   ├── state.js    # State management
    │   ├── security.js # Security utilities
    │   └── cache.js    # API caching
    │
    ├── auth/           # Authentication
    │   ├── auth-api.js # Login/register API
    │   ├── auth-ui.js  # Auth UI handlers
    │   └── token.js    # Token management
    │
    ├── pets/           # Pet management
    │   ├── pets-api.js     # CRUD API
    │   ├── pets-ui.js      # Display & render
    │   ├── pets-details.js # Detail modal
    │   ├── pets-form.js    # Create/edit forms
    │   └── pets-filters.js # Search & filters
    │
    ├── user/           # User features
    │   ├── profile-api.js  # Profile API
    │   ├── profile-ui.js   # Profile UI
    │   ├── my-pets.js      # User's pets
    │   └── favorites.js    # Favorites & cart
    │
    ├── wallet/         # Wallet system
    │   ├── wallet-api.js      # Wallet API
    │   ├── wallet-ui.js       # Wallet UI
    │   └── transactions.js    # Transactions
    │
    ├── chat/           # Chat system (UUID support)
    │   ├── chat-api.js # Chat API with UUID
    │   └── chat-ui.js  # Chat interface
    │
    └── ui/             # UI utilities
        ├── formatters.js      # Format helpers
        ├── modals.js          # Modal management
        ├── notifications.js   # Toast notifications
        ├── loading.js         # Loading indicators
        └── utils.js           # General utilities
```

---

## 🚀 Quick Start

### Sử Dụng Version Modular (Recommended)

File `index.html` đã được cập nhật để sử dụng `app-new.js`:

```html
<!-- Đã được cấu hình sẵn -->
<script type="module" src="app-new.js"></script>
```

Chỉ cần mở `index.html` trong browser hỗ trợ ES6 modules (Chrome, Firefox, Edge, Safari).

### Quay Lại Version Legacy (Nếu Cần)

Nếu gặp vấn đề, có thể quay lại version cũ:

```html
<!-- Thay đổi trong index.html -->
<script src="app.js"></script>
```

---

## 📖 Hướng Dẫn Sử Dụng Modules

### Import Modules

```javascript
// Import từ core
import { API_BASE } from './js/core/config.js';
import { getCurrentUser } from './js/core/state.js';

// Import từ features
import { fetchAllPets } from './js/pets/pets-api.js';
import { displayPets } from './js/pets/pets-ui.js';

// Import utilities
import { showNotification } from './js/ui/notifications.js';
import { formatPrice } from './js/ui/formatters.js';
```

### Tạo Module Mới

1. **Tạo file trong thư mục phù hợp**
   ```javascript
   // js/features/my-feature.js
   import { API_BASE } from '../core/config.js';
   
   export async function myFunction() {
       // Your code here
   }
   ```

2. **Import vào app-new.js**
   ```javascript
   import { myFunction } from './js/features/my-feature.js';
   ```

3. **Expose globally nếu cần (cho HTML onclick)**
   ```javascript
   window.myFunction = myFunction;
   ```

---

## 🔧 Module Details

### Core Modules

#### config.js
```javascript
import { API_BASE, PROVINCES, PET_SPECIES } from './js/core/config.js';
```
- API configuration
- Constants và enums
- Application settings

#### state.js
```javascript
import { getCurrentUser, updateCurrentUser, clearUserState } from './js/core/state.js';
```
- User state management
- Secure storage
- State persistence

#### security.js
```javascript
import { encrypt, decrypt, sanitizeUserData } from './js/core/security.js';
```
- Encryption/decryption
- Data sanitization
- Security utilities

#### cache.js
```javascript
import { apiCache } from './js/core/cache.js';
```
- API response caching
- Cache invalidation
- Performance optimization

### Auth Modules

#### auth-api.js
```javascript
import { login, register, logout, isLoggedIn } from './js/auth/auth-api.js';
```
- Authentication API calls
- User session management

#### auth-ui.js
```javascript
import { handleLogin, handleRegister, updateUIForLoggedInUser } from './js/auth/auth-ui.js';
```
- Login/register UI handlers
- UI state updates

#### token.js
```javascript
import { getToken, setToken, isTokenExpired } from './js/auth/token.js';
```
- JWT token management
- Token validation

### Pets Modules

#### pets-api.js
```javascript
import { fetchAllPets, createPet, updatePet, deletePet } from './js/pets/pets-api.js';
```
- Pet CRUD operations
- Search và filtering API

#### pets-ui.js
```javascript
import { displayPets, createPetItem } from './js/pets/pets-ui.js';
```
- Pet listing display
- Pet card rendering

#### pets-details.js
```javascript
import { showPetDetails, closePetDetailsModal } from './js/pets/pets-details.js';
```
- Pet detail modal
- Image gallery

#### pets-form.js
```javascript
import { handleAddPet, validatePetForm } from './js/pets/pets-form.js';
```
- Pet creation/editing forms
- Form validation

#### pets-filters.js
```javascript
import { applyFilters, sortPets, searchPets } from './js/pets/pets-filters.js';
```
- Search functionality
- Filter và sort

### User Modules

#### profile-api.js
```javascript
import { loadEnhancedUserData, updateUserProfile, uploadAvatar } from './js/user/profile-api.js';
```
- Profile API operations

#### profile-ui.js
```javascript
import { loadUserProfile, displayUserProfile } from './js/user/profile-ui.js';
```
- Profile display và editing

#### my-pets.js
```javascript
import { loadMyPets, showMyPets } from './js/user/my-pets.js';
```
- User's pet management

#### favorites.js
```javascript
import { loadFavorites, toggleFavorite, loadCart } from './js/user/favorites.js';
```
- Favorites và cart management

### Wallet Modules

#### wallet-api.js
```javascript
import { fetchTransactionHistory, processDeposit, processWithdraw } from './js/wallet/wallet-api.js';
```
- Wallet API operations

#### wallet-ui.js
```javascript
import { updateWalletDisplay, showWallet } from './js/wallet/wallet-ui.js';
```
- Wallet UI display

#### transactions.js
```javascript
import { loadAllTransactions, exportTransactionsToCSV } from './js/wallet/transactions.js';
```
- Transaction history
- Export features

### Chat Modules (UUID Support)

#### chat-api.js
```javascript
import { getOrCreateConversation, sendMessage } from './js/chat/chat-api.js';
```
- Chat API với UUID support
- Conversation management

#### chat-ui.js
```javascript
import { loadChatMessages, openChatWithUser } from './js/chat/chat-ui.js';
```
- Chat interface
- Message display

### UI Modules

#### formatters.js
```javascript
import { formatPrice, formatAge, formatDate } from './js/ui/formatters.js';
```
- Display formatting utilities

#### modals.js
```javascript
import { showModal, closeModal, createModal } from './js/ui/modals.js';
```
- Modal management

#### notifications.js
```javascript
import { showNotification, showSuccess, showError } from './js/ui/notifications.js';
```
- Toast notifications

#### loading.js
```javascript
import { showLoading, hideLoading, setButtonLoading } from './js/ui/loading.js';
```
- Loading indicators

#### utils.js
```javascript
import { debounce, throttle, copyToClipboard, scrollToSection } from './js/ui/utils.js';
```
- General utilities

---

## 🧪 Testing

### Test Individual Modules

```javascript
// test-module.html
<script type="module">
    import { fetchAllPets } from './js/pets/pets-api.js';
    
    async function test() {
        const pets = await fetchAllPets();
        console.log('Pets:', pets);
    }
    
    test();
</script>
```

### Browser Console Testing

```javascript
// Open browser console
const { getCurrentUser } = await import('./js/core/state.js');
console.log(getCurrentUser());

const { formatPrice } = await import('./js/ui/formatters.js');
console.log(formatPrice(1000000)); // "1.000.000đ"
```

---

## 🐛 Troubleshooting

### Module Not Found Error

```
Uncaught TypeError: Failed to resolve module specifier
```

**Giải pháp:**
- Đảm bảo path đúng (relative import: `./` or `../`)
- Kiểm tra tên file chính xác
- Verify file tồn tại

### CORS Error (Local Development)

```
Access to script at 'file://...' from origin 'null' has been blocked by CORS
```

**Giải pháp:**
Chạy local server:

```bash
# Python
python -m http.server 8000

# Node.js
npx http-server

# PHP
php -S localhost:8000
```

Sau đó truy cập: `http://localhost:8000`

### Function Not Defined

```
Uncaught ReferenceError: functionName is not defined
```

**Giải pháp:**
- Expose function globally trong `app-new.js`:
  ```javascript
  window.functionName = functionName;
  ```

---

## 📊 Performance Benefits

### Before (Monolithic)
- ❌ Single 9,811 line file
- ❌ Load everything at once
- ❌ Hard to cache effectively
- ❌ Slow development builds

### After (Modular)
- ✅ 26 focused modules
- ✅ Tree-shaking possible
- ✅ Better browser caching
- ✅ Faster development
- ✅ 97% smaller main file

---

## 🚀 Advanced Usage

### Dynamic Imports (Code Splitting)

```javascript
// Load module only when needed
async function openChat() {
    const { openChatWithUser } = await import('./js/chat/chat-ui.js');
    openChatWithUser(userId, userName);
}
```

### Module Bundling (Optional)

Sử dụng bundler cho production:

```bash
# Vite
npm install -D vite
npx vite build

# Rollup
npm install -D rollup
npx rollup -c
```

---

## 📝 Best Practices

### 1. Module Naming
- Use kebab-case: `my-module.js`
- Descriptive names: `pets-api.js` not `api.js`
- Group by feature: `pets/`, `user/`, `wallet/`

### 2. Exports
```javascript
// Named exports (preferred)
export function myFunction() { }
export const myConstant = 123;

// Default export (use sparingly)
export default MyClass;
```

### 3. Imports
```javascript
// Import specific functions
import { func1, func2 } from './module.js';

// Import all (avoid if possible)
import * as Module from './module.js';

// Import default
import MyClass from './module.js';
```

### 4. Dependencies
- Keep dependencies minimal
- Avoid circular dependencies
- Document dependencies in comments

### 5. File Size
- Keep modules focused (200-500 lines)
- Split large files into smaller ones
- One responsibility per module

---

## 🔄 Migration Checklist

- [x] Phase 1-9: All modules created
- [x] index.html updated
- [x] app-new.js orchestrator created
- [ ] Test all features work
- [ ] Check browser console for errors
- [ ] Test on different browsers
- [ ] Deploy to staging
- [ ] Monitor for issues
- [ ] Deploy to production

---

## 📞 Support

Có vấn đề? Kiểm tra:

1. **MODULARIZATION_PROGRESS.md** - Chi tiết tiến độ
2. **Browser Console** - Lỗi import/runtime
3. **Network Tab** - Module loading issues

---

## 🎓 Learning Resources

- [MDN: JavaScript Modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
- [ES6 Modules Syntax](https://javascript.info/modules-intro)
- [Module Best Practices](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules#other_differences_between_modules_and_standard_scripts)

---

**Created with ❤️ by HiPet Team**
