/**
 * Setup Dependencies
 */
let UserModel;

if (typeof module !== 'undefined' && module.exports) {
    // Lingkungan Node.js
    UserModel = require('../models/User');
} else {
    // Lingkungan Browser
    UserModel = window.User;
}

/**
 * User Repository
 * Menangani logika database/storage untuk data User
 */
class UserRepository {
    constructor(storageManager) {
        if (!storageManager) {
            throw new Error('UserRepository membutuhkan StorageManager');
        }

        this.storage = storageManager;
        this.users = new Map(); // Cache in-memory
        this.storageKey = 'users';
        
        this._loadUsersFromStorage();
    }
    
    /**
     * Buat user baru dengan validasi
     */
    create(userData) {
        try {
            if (this.findByUsername(userData.username)) {
                throw new Error(`Username '${userData.username}' sudah digunakan`);
            }
            if (this.findByEmail(userData.email)) {
                throw new Error(`Email '${userData.email}' sudah digunakan`);
            }
            
            const user = new UserModel(userData.username, userData.email, userData.fullName);
            
            this.users.set(user.id, user);
            this._saveUsersToStorage();
            
            return user;
        } catch (error) {
            // Dalam cybersecurity, log error internal sebaiknya tidak diekspos ke end-user
            console.error('Error creating user:', error.message);
            throw error;
        }
    }
    
    findById(id) {
        return this.users.get(id) || null;
    }
    
    findByUsername(username) {
        if (!username) return null;
        const normalized = username.toLowerCase();
        
        for (const user of this.users.values()) {
            if (user.username && user.username.toLowerCase() === normalized) {
                return user;
            }
        }
        return null;
    }
    
    findByEmail(email) {
        if (!email) return null;
        const normalized = email.toLowerCase();
        
        for (const user of this.users.values()) {
            if (user.email && user.email.toLowerCase() === normalized) {
                return user;
            }
        }
        return null;
    }

    /**
     * PERBAIKAN: Method Search yang sebelumnya hilang
     * Digunakan untuk mencari user berdasarkan query teks
     */
    search(query) {
        if (!query) return [];
        
        // Defensive programming: pastikan query adalah string
        const normalizedQuery = String(query).toLowerCase();
        
        return this.findAll().filter(user => {
            const usernameMatch = user.username?.toLowerCase().includes(normalizedQuery);
            const emailMatch = user.email?.toLowerCase().includes(normalizedQuery);
            const nameMatch = user.fullName?.toLowerCase().includes(normalizedQuery);
            
            return usernameMatch || emailMatch || nameMatch;
        });
    }
    
    findAll() {
        return Array.from(this.users.values());
    }
    
    findActive() {
        return this.findAll().filter(user => user.isActive);
    }
    
    update(id, updates) {
        const user = this.findById(id);
        if (!user) return null;
        
        try {
            if (updates.fullName !== undefined || updates.email !== undefined) {
                user.updateProfile(updates.fullName, updates.email);
            }
            if (updates.preferences) {
                user.updatePreferences(updates.preferences);
            }
            if (updates.isActive !== undefined) {
                updates.isActive ? user.activate() : user.deactivate();
            }
            
            this._saveUsersToStorage();
            return user;
        } catch (error) {
            console.error('Error updating user:', error);
            throw error;
        }
    }
    
    delete(id) {
        const user = this.findById(id);
        if (!user) return false;
        
        user.deactivate(); // Soft delete (Best practice untuk audit trail)
        this._saveUsersToStorage();
        return true;
    }

    recordLogin(id) {
        const user = this.findById(id);
        if (user) {
            user.recordLogin();
            this._saveUsersToStorage();
        }
        return user;
    }
    
    getStats() {
        const allUsers = this.findAll();
        const activeUsers = this.findActive();
        
        const oneDayAgo = new Date();
        oneDayAgo.setDate(oneDayAgo.getDate() - 1);
        
        const recentLogins = allUsers.filter(user => {
            return user.lastLoginAt && new Date(user.lastLoginAt) > oneDayAgo;
        }).length;

        return {
            total: allUsers.length,
            active: activeUsers.length,
            inactive: allUsers.length - activeUsers.length,
            recentLogins: recentLogins
        };
    }
    
    // --- Private Methods ---
    
    _loadUsersFromStorage() {
        try {
            const usersData = this.storage.load(this.storageKey, []);
            this.users.clear();
            
            if (Array.isArray(usersData)) {
                usersData.forEach(userData => {
                    try {
                        const user = UserModel.fromJSON(userData);
                        this.users.set(user.id, user);
                    } catch (err) {
                        console.warn('Gagal memuat user:', err.message);
                    }
                });
            }
        } catch (error) {
            console.error('Error loading users from storage:', error);
        }
    }
    
    _saveUsersToStorage() {
        try {
            const usersData = Array.from(this.users.values()).map(user => user.toJSON());
            this.storage.save(this.storageKey, usersData);
        } catch (error) {
            console.error('Error saving users to storage:', error);
        }
    }
}

/**
 * Export Logic
 */
if (typeof module !== 'undefined' && module.exports) {
    module.exports = UserRepository;
} else {
    window.UserRepository = UserRepository;
}