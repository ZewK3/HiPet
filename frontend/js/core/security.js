// ==============================================
// SECURITY AND DATA PROTECTION MODULE
// ==============================================

/**
 * Security utilities for protecting sensitive data
 */
export const SecurityManager = {
    // Simple encryption key derivation from user session
    getEncryptionKey() {
        // Use a combination of factors to create a session-specific key
        const factors = [
            navigator.userAgent.slice(0, 20),
            window.location.hostname,
            Date.now().toString().slice(0, 8) // Changes daily
        ];
        return btoa(factors.join('|')).slice(0, 32);
    },

    // Simple XOR encryption for localStorage data
    encrypt(data) {
        try {
            const jsonString = JSON.stringify(data);
            const key = this.getEncryptionKey();
            let encrypted = '';
            
            for (let i = 0; i < jsonString.length; i++) {
                const charCode = jsonString.charCodeAt(i) ^ key.charCodeAt(i % key.length);
                encrypted += String.fromCharCode(charCode);
            }
            
            return btoa(encrypted);
        } catch (error) {
            console.warn('Encryption failed, storing as plaintext');
            return JSON.stringify(data);
        }
    },

    decrypt(encryptedData) {
        try {
            if (!encryptedData) return null;
            
            const encrypted = atob(encryptedData);
            const key = this.getEncryptionKey();
            let decrypted = '';
            
            for (let i = 0; i < encrypted.length; i++) {
                const charCode = encrypted.charCodeAt(i) ^ key.charCodeAt(i % key.length);
                decrypted += String.fromCharCode(charCode);
            }
            
            return JSON.parse(decrypted);
        } catch (error) {
            // Fallback to plaintext if decryption fails
            try {
                return JSON.parse(encryptedData);
            } catch (e) {
                console.warn('Data decryption failed');
                return null;
            }
        }
    },

    // Secure localStorage operations
    setSecureItem(key, data) {
        try {
            const encrypted = this.encrypt(data);
            localStorage.setItem(`sec_${key}`, encrypted);
        } catch (error) {
            console.warn('Secure storage failed:', error);
        }
    },

    getSecureItem(key) {
        try {
            const encrypted = localStorage.getItem(`sec_${key}`);
            return this.decrypt(encrypted);
        } catch (error) {
            console.warn('Secure retrieval failed:', error);
            return null;
        }
    },

    removeSecureItem(key) {
        localStorage.removeItem(`sec_${key}`);
    },

    // Clean sensitive data older than specified time
    cleanOldChatData(maxAgeHours = 24) {
        const cutoffTime = Date.now() - (maxAgeHours * 60 * 60 * 1000);
        
        Object.keys(localStorage).forEach(key => {
            if (key.startsWith('chat-') || key.startsWith('room-')) {
                try {
                    const data = JSON.parse(localStorage.getItem(key));
                    if (data.timestamp && data.timestamp < cutoffTime) {
                        localStorage.removeItem(key);
                        console.log(`🧹 Cleaned old chat data: ${key}`);
                    }
                } catch (error) {
                    // Remove invalid data
                    localStorage.removeItem(key);
                }
            }
        });
    },

    /**
     * Sanitize user data before storing
     * Remove sensitive fields and validate structure
     */
    sanitizeUserData(user) {
        if (!user || typeof user !== 'object') {
            return null;
        }

        // Create safe copy with only allowed fields
        const sanitized = {
            uuid: user.uuid || user.id,
            name: user.name || '',
            email: user.email || '',
            phone: user.phone || null,
            role: user.role || 'user',
            balance: user.balance || 0,
            location: user.location || null,
            bio: user.bio || null,
            avatar_url: user.avatar_url || null,
            rating: user.rating || 5.0,
            total_pet_views: user.total_pet_views || 0,
            total_pet_favorites: user.total_pet_favorites || 0,
            created_at: user.created_at,
            updated_at: user.updated_at
        };

        // Remove password or any sensitive fields that might leak
        delete sanitized.password;
        delete sanitized.password_hash;

        return sanitized;
    }
};

export default SecurityManager;
