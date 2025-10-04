// HiPet Unified Dashboard JavaScript
// Professional admin interface for comprehensive system management

// API Configuration
const API_CONFIG = {
    baseUrl: 'https://api.zewk.fun',
    endpoints: {
        // Authentication
        login: '/api/auth/login',
        logout: '/api/auth/logout',
        verifyToken: '/api/auth/verify-token',
        
        // Admin endpoints
        adminDashboard: '/api/admin/dashboard',
        adminUsers: '/api/admin/users',
        adminPets: '/api/admin/pets',
        adminTransactions: '/api/admin/transactions',
        
        // Support endpoints
        supportDashboard: '/api/support/dashboard',
        supportTickets: '/api/support/tickets',
        supportRooms: '/api/support/rooms',
        supportMessages: '/api/support/messages',
        supportStats: '/api/support/stats',
        supportReports: '/api/support/reports',
        
        // Marketing/Ads endpoints
        adsActive: '/api/ads/active',
        campaigns: '/api/marketing/campaigns',
        
        // System endpoints
        systemHealth: '/api/system/health',
        systemStatus: '/api/system/status'
    }
};

// Global State Management
class DashboardState {
    constructor() {
        this.currentUser = null;
        this.authToken = localStorage.getItem('hipet_token');
        this.currentSection = 'dashboard';
        this.charts = {};
        this.intervals = {};
        this.cache = new Map();
    }

    setUser(user) {
        this.currentUser = user;
        this.updateUserDisplay();
    }

    setToken(token) {
        this.authToken = token;
        if (token) {
            localStorage.setItem('hipet_token', token);
        } else {
            localStorage.removeItem('hipet_token');
        }
    }

    updateUserDisplay() {
        if (this.currentUser) {
            const userName = document.getElementById('userName');
            const userAvatar = document.getElementById('userAvatar');
            
            if (userName) userName.textContent = this.currentUser.name || 'Admin';
            if (userAvatar) userAvatar.textContent = (this.currentUser.name || 'A').charAt(0).toUpperCase();
        }
    }

    clearIntervals() {
        Object.values(this.intervals).forEach(interval => clearInterval(interval));
        this.intervals = {};
    }

    destroyCharts() {
        Object.values(this.charts).forEach(chart => {
            if (chart && typeof chart.destroy === 'function') {
                chart.destroy();
            }
        });
        this.charts = {};
    }
}

// Initialize global state
const dashboard = new DashboardState();

// Authentication Functions
class AuthManager {
    static async login(loginData) {
        try {
            const response = await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.login}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(loginData)
            });

            const result = await response.json();

            if (result.success && result.token) {
                dashboard.setToken(result.token);
                dashboard.setUser(result.user);
                return { success: true, data: result };
            } else {
                return { success: false, error: result.message || 'Login failed' };
            }
        } catch (error) {
            console.error('Login error:', error);
            return { success: false, error: error.message };
        }
    }

    static async logout() {
        try {
            // Call logout endpoint if available
            if (dashboard.authToken) {
                await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.logout}`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${dashboard.authToken}`,
                        'Content-Type': 'application/json'
                    }
                });
            }
        } catch (error) {
            console.warn('Logout API call failed:', error);
        } finally {
            // Clear local state regardless
            dashboard.setToken(null);
            dashboard.setUser(null);
            dashboard.clearIntervals();
            dashboard.destroyCharts();
        }
    }

    static async verifyToken() {
        if (!dashboard.authToken) return false;

        try {
            const response = await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.verifyToken}`, {
                headers: {
                    'Authorization': `Bearer ${dashboard.authToken}`
                }
            });

            const result = await response.json();
            
            if (result.valid && result.user) {
                dashboard.setUser(result.user);
                return true;
            } else {
                dashboard.setToken(null);
                return false;
            }
        } catch (error) {
            console.error('Token verification failed:', error);
            dashboard.setToken(null);
            return false;
        }
    }
}

// API Helper Functions
class APIHelper {
    static async call(endpoint, options = {}) {
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        if (dashboard.authToken) {
            headers['Authorization'] = `Bearer ${dashboard.authToken}`;
        }

        try {
            const response = await fetch(`${API_CONFIG.baseUrl}${endpoint}`, {
                ...options,
                headers
            });

            if (response.status === 401) {
                // Token expired or invalid
                dashboard.setToken(null);
                UIManager.showLogin();
                throw new Error('Authentication required');
            }

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error(`API call failed for ${endpoint}:`, error);
            throw error;
        }
    }

    static async cachedCall(endpoint, options = {}, cacheTime = 60000) {
        const cacheKey = `${endpoint}-${JSON.stringify(options)}`;
        const cached = dashboard.cache.get(cacheKey);
        
        if (cached && Date.now() - cached.timestamp < cacheTime) {
            return cached.data;
        }

        const data = await this.call(endpoint, options);
        dashboard.cache.set(cacheKey, {
            data,
            timestamp: Date.now()
        });

        return data;
    }
}

// UI Management Functions
class UIManager {
    static showLogin() {
        document.getElementById('loginScreen').style.display = 'flex';
        document.getElementById('dashboardWrapper').style.display = 'none';
    }

    static showDashboard() {
        document.getElementById('loginScreen').style.display = 'none';
        document.getElementById('dashboardWrapper').style.display = 'block';
    }

    static switchSection(sectionId) {
        // Update navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        const activeNavItem = document.querySelector(`[data-section="${sectionId}"]`);
        if (activeNavItem) {
            activeNavItem.classList.add('active');
        }

        // Update content
        document.querySelectorAll('.content-section').forEach(section => {
            section.classList.remove('active');
        });
        const activeSection = document.getElementById(sectionId);
        if (activeSection) {
            activeSection.classList.add('active');
        }

        // Update page title
        const titles = {
            dashboard: 'Dashboard',
            analytics: 'Phân tích',
            users: 'Người dùng',
            pets: 'Thú cưng',
            transactions: 'Giao dịch',
            support: 'Hỗ trợ',
            tickets: 'Tickets',
            knowledge: 'Kiến thức',
            campaigns: 'Chiến dịch',
            ads: 'Quảng cáo',
            settings: 'Cài đặt',
            reports: 'Báo cáo'
        };
        
        const pageTitle = document.getElementById('pageTitle');
        if (pageTitle) {
            pageTitle.textContent = titles[sectionId] || 'Dashboard';
        }

        // Store current section
        dashboard.currentSection = sectionId;

        // Load section data
        DataLoader.loadSectionData(sectionId);
    }

    static showLoading(element) {
        if (element) {
            element.classList.add('loading');
        }
    }

    static hideLoading(element) {
        if (element) {
            element.classList.remove('loading');
        }
    }

    static showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
            <button class="notification-close">&times;</button>
        `;

        // Add to container
        let container = document.getElementById('notificationContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'notificationContainer';
            container.className = 'notification-container';
            document.body.appendChild(container);
        }

        container.appendChild(notification);

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 5000);

        // Close button functionality
        notification.querySelector('.notification-close').addEventListener('click', () => {
            notification.remove();
        });
    }
}

// Data Loading Functions
class DataLoader {
    static async loadDashboardData() {
        try {
            const data = await APIHelper.call(API_CONFIG.endpoints.adminDashboard);
            
            // Update stats
            if (data.userStats) {
                this.updateElement('totalUsers', data.userStats.total_users || 0);
                this.updateElement('usersChange', `+${data.userStats.growth_percentage || 0}%`);
            }
            
            if (data.petStats) {
                this.updateElement('totalPets', data.petStats.total_pets || 0);
                this.updateElement('petsChange', `+${data.petStats.growth_percentage || 0}%`);
            }
            
            if (data.transactionStats) {
                this.updateElement('todayTransactions', data.transactionStats.today_count || 0);
                this.updateElement('transactionsChange', `+${data.transactionStats.growth_percentage || 0}%`);
                this.updateElement('monthlyRevenue', UtilityFunctions.formatCurrency(data.transactionStats.monthly_revenue || 0));
                this.updateElement('revenueChange', `+${data.transactionStats.revenue_growth || 0}%`);
            }

            // Load charts
            ChartManager.loadCharts(data);
            
            // Load recent transactions
            this.loadRecentTransactions(data.recentTransactions || []);
            
        } catch (error) {
            console.error('Error loading dashboard data:', error);
            UIManager.showNotification('Không thể tải dữ liệu dashboard', 'error');
        }
    }

    static async loadSectionData(sectionId) {
        switch (sectionId) {
            case 'dashboard':
                await this.loadDashboardData();
                break;
            case 'users':
                await this.loadUsers();
                break;
            case 'pets':
                await this.loadPets();
                break;
            case 'transactions':
                await this.loadTransactions();
                break;
            case 'tickets':
                await this.loadTickets();
                break;
            case 'support':
                await this.loadSupportData();
                break;
            case 'ads':
                await this.loadAds();
                break;
        }
    }

    static async loadUsers() {
        try {
            const data = await APIHelper.call(API_CONFIG.endpoints.adminUsers);
            const tbody = document.getElementById('usersTable');
            
            if (tbody && data.users) {
                tbody.innerHTML = data.users.map(user => `
                    <tr>
                        <td>${user.id}</td>
                        <td>${user.name || ''}</td>
                        <td>${user.email || ''}</td>
                        <td><span class="badge badge-${user.role || 'user'}">${user.role || 'user'}</span></td>
                        <td><span class="status-badge status-${user.is_active ? 'active' : 'inactive'}">${user.is_active ? 'Hoạt động' : 'Không hoạt động'}</span></td>
                        <td>${UtilityFunctions.formatDate(user.created_at)}</td>
                        <td>
                            <button class="btn btn-sm btn-secondary" onclick="editUser(${user.id})">
                                <i class="fas fa-edit"></i>
                            </button>
                        </td>
                    </tr>
                `).join('');
            }
        } catch (error) {
            console.error('Error loading users:', error);
            UIManager.showNotification('Không thể tải danh sách người dùng', 'error');
        }
    }

    static async loadPets() {
        try {
            const data = await APIHelper.call(API_CONFIG.endpoints.adminPets);
            const tbody = document.getElementById('petsTable');
            
            if (tbody && data.pets) {
                tbody.innerHTML = data.pets.map(pet => `
                    <tr>
                        <td>${pet.id}</td>
                        <td>${pet.name || ''}</td>
                        <td>${pet.species || ''}</td>
                        <td>${UtilityFunctions.formatCurrency(pet.price || 0)}</td>
                        <td>${pet.seller_name || ''}</td>
                        <td><span class="status-badge status-${UtilityFunctions.getStatusClass(pet.status)}">${pet.status || 'unknown'}</span></td>
                        <td>
                            <button class="btn btn-sm btn-secondary" onclick="editPet(${pet.id})">
                                <i class="fas fa-edit"></i>
                            </button>
                        </td>
                    </tr>
                `).join('');
            }
        } catch (error) {
            console.error('Error loading pets:', error);
            UIManager.showNotification('Không thể tải danh sách thú cưng', 'error');
        }
    }

    static async loadTransactions() {
        try {
            const data = await APIHelper.call(API_CONFIG.endpoints.adminTransactions);
            const tbody = document.getElementById('transactionsTable');
            
            if (tbody && data.transactions) {
                tbody.innerHTML = data.transactions.map(transaction => `
                    <tr>
                        <td>${transaction.id}</td>
                        <td>${transaction.buyer_name || ''}</td>
                        <td>${transaction.seller_name || ''}</td>
                        <td>${transaction.pet_name || ''}</td>
                        <td>${UtilityFunctions.formatCurrency(transaction.amount || 0)}</td>
                        <td><span class="status-badge status-${UtilityFunctions.getStatusClass(transaction.status)}">${transaction.status || 'unknown'}</span></td>
                        <td>${UtilityFunctions.formatDate(transaction.created_at)}</td>
                    </tr>
                `).join('');
            }
        } catch (error) {
            console.error('Error loading transactions:', error);
            UIManager.showNotification('Không thể tải danh sách giao dịch', 'error');
        }
    }

    static async loadTickets() {
        try {
            const data = await APIHelper.call(API_CONFIG.endpoints.supportTickets);
            const tbody = document.getElementById('ticketsTable');
            
            if (tbody && data.tickets) {
                tbody.innerHTML = data.tickets.map(ticket => `
                    <tr>
                        <td>${ticket.id}</td>
                        <td>${ticket.subject || ''}</td>
                        <td>${ticket.user_name || ''}</td>
                        <td><span class="status-badge status-${UtilityFunctions.getStatusClass(ticket.status)}">${ticket.status || 'unknown'}</span></td>
                        <td><span class="priority-badge priority-${ticket.priority || 'normal'}">${ticket.priority || 'normal'}</span></td>
                        <td>${UtilityFunctions.formatDate(ticket.created_at)}</td>
                        <td>
                            <button class="btn btn-sm btn-secondary" onclick="viewTicket(${ticket.id})">
                                <i class="fas fa-eye"></i>
                            </button>
                        </td>
                    </tr>
                `).join('');
            }
        } catch (error) {
            console.error('Error loading tickets:', error);
            UIManager.showNotification('Không thể tải danh sách tickets', 'error');
        }
    }

    static async loadSupportData() {
        try {
            const data = await APIHelper.call(API_CONFIG.endpoints.supportDashboard);
            
            if (data.ticketStats) {
                this.updateElement('newTickets', data.ticketStats.new || 0);
                this.updateElement('pendingTickets', data.ticketStats.pending || 0);
                this.updateElement('resolvedTickets', data.ticketStats.resolved || 0);
                this.updateElement('satisfactionRate', (data.ticketStats.satisfaction_rate || 0) + '%');
            }
        } catch (error) {
            console.error('Error loading support data:', error);
            UIManager.showNotification('Không thể tải dữ liệu hỗ trợ', 'error');
        }
    }

    static async loadAds() {
        try {
            const data = await APIHelper.call(API_CONFIG.endpoints.adsActive);
            const tbody = document.getElementById('adsTable');
            
            if (tbody && data.ads) {
                tbody.innerHTML = data.ads.map(ad => `
                    <tr>
                        <td>${ad.id}</td>
                        <td>${ad.name || ad.title || ''}</td>
                        <td>${ad.type || ''}</td>
                        <td><span class="status-badge status-${UtilityFunctions.getStatusClass(ad.status)}">${ad.status || 'unknown'}</span></td>
                        <td>${UtilityFunctions.formatCurrency(ad.budget || 0)}</td>
                        <td>${ad.ctr || '0'}%</td>
                        <td>
                            <button class="btn btn-sm btn-secondary" onclick="editAd(${ad.id})">
                                <i class="fas fa-edit"></i>
                            </button>
                        </td>
                    </tr>
                `).join('');
            }
        } catch (error) {
            console.error('Error loading ads:', error);
            UIManager.showNotification('Không thể tải danh sách quảng cáo', 'error');
        }
    }

    static loadRecentTransactions(transactions) {
        const tbody = document.getElementById('recentTransactions');
        if (tbody && transactions) {
            tbody.innerHTML = transactions.slice(0, 10).map(transaction => `
                <tr>
                    <td>${transaction.id}</td>
                    <td>${transaction.buyer_name || 'N/A'}</td>
                    <td>${transaction.pet_name || 'N/A'}</td>
                    <td>${UtilityFunctions.formatCurrency(transaction.amount || 0)}</td>
                    <td><span class="status-badge status-${UtilityFunctions.getStatusClass(transaction.status)}">${transaction.status || 'unknown'}</span></td>
                    <td>${UtilityFunctions.formatDate(transaction.created_at)}</td>
                </tr>
            `).join('');
        }
    }

    static updateElement(id, value) {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = value;
        }
    }
}

// Chart Management
class ChartManager {
    static loadCharts(data) {
        this.loadUserActivityChart(data);
        this.loadRevenueChart(data);
    }

    static loadUserActivityChart(data) {
        const ctx = document.getElementById('userActivityChart');
        if (!ctx || !data.userStats || !data.userStats.trend) return;

        // Destroy existing chart
        if (dashboard.charts.userActivity) {
            dashboard.charts.userActivity.destroy();
        }

        dashboard.charts.userActivity = new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.userStats.trend.map((_, i) => `Ngày ${i + 1}`),
                datasets: [{
                    label: 'Người dùng hoạt động',
                    data: data.userStats.trend,
                    borderColor: 'var(--primary-color)',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
    }

    static loadRevenueChart(data) {
        const ctx = document.getElementById('revenueChart');
        if (!ctx || !data.transactionStats || !data.transactionStats.monthly) return;

        // Destroy existing chart
        if (dashboard.charts.revenue) {
            dashboard.charts.revenue.destroy();
        }

        dashboard.charts.revenue = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: data.transactionStats.monthly.map((_, i) => `Tháng ${i + 1}`),
                datasets: [{
                    label: 'Doanh thu',
                    data: data.transactionStats.monthly,
                    backgroundColor: 'var(--success-color)',
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
    }
}

// Utility Functions
class UtilityFunctions {
    static formatCurrency(amount) {
        if (typeof amount !== 'number') amount = 0;
        return new Intl.NumberFormat('vi-VN', {
            style: 'currency',
            currency: 'VND'
        }).format(amount);
    }

    static formatDate(dateString) {
        if (!dateString) return 'N/A';
        try {
            return new Date(dateString).toLocaleDateString('vi-VN');
        } catch (error) {
            return 'N/A';
        }
    }

    static formatDateTime(dateString) {
        if (!dateString) return 'N/A';
        try {
            return new Date(dateString).toLocaleString('vi-VN');
        } catch (error) {
            return 'N/A';
        }
    }

    static getStatusClass(status) {
        if (!status) return 'pending';
        
        switch (status.toLowerCase()) {
            case 'active':
            case 'available':
            case 'resolved':
            case 'completed':
            case 'success':
                return 'active';
            case 'pending':
            case 'processing':
            case 'reviewing':
                return 'pending';
            case 'inactive':
            case 'cancelled':
            case 'rejected':
            case 'failed':
                return 'inactive';
            default:
                return 'pending';
        }
    }

    static debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    static throttle(func, limit) {
        let inThrottle;
        return function(...args) {
            if (!inThrottle) {
                func.apply(this, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    }
}

// Event Handlers
async function handleLogin(event) {
    event.preventDefault();
    
    const form = event.target;
    const formData = new FormData(form);
    const loginData = {
        email: formData.get('email'),
        password: formData.get('password')
    };

    const btnText = form.querySelector('.btn-text');
    const btnLoading = form.querySelector('.btn-loading');
    
    if (btnText) btnText.style.display = 'none';
    if (btnLoading) btnLoading.style.display = 'inline-block';

    try {
        const result = await AuthManager.login(loginData);
        
        if (result.success) {
            UIManager.showDashboard();
            DataLoader.loadDashboardData();
            UIManager.showNotification('Đăng nhập thành công!', 'success');
        } else {
            UIManager.showNotification(result.error, 'error');
        }
    } catch (error) {
        UIManager.showNotification('Lỗi kết nối: ' + error.message, 'error');
    } finally {
        if (btnText) btnText.style.display = 'inline-block';
        if (btnLoading) btnLoading.style.display = 'none';
    }
}

async function handleLogout() {
    if (confirm('Bạn có chắc muốn đăng xuất?')) {
        await AuthManager.logout();
        UIManager.showLogin();
        UIManager.showNotification('Đã đăng xuất thành công', 'info');
    }
}

// Refresh Functions
const refreshUsers = () => DataLoader.loadUsers();
const refreshPets = () => DataLoader.loadPets();
const refreshTransactions = () => DataLoader.loadTransactions();
const refreshTickets = () => DataLoader.loadTickets();
const refreshAds = () => DataLoader.loadAds();

// Edit Functions (placeholders for future implementation)
const editUser = (userId) => console.log('Edit user:', userId);
const editPet = (petId) => console.log('Edit pet:', petId);
const editAd = (adId) => console.log('Edit ad:', adId);
const viewTicket = (ticketId) => console.log('View ticket:', ticketId);

// Initialization
document.addEventListener('DOMContentLoaded', async function() {
    // Login form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.dataset.section;
            if (section) {
                UIManager.switchSection(section);
            }
        });
    });

    // Auto-login if token exists
    if (dashboard.authToken) {
        const isValid = await AuthManager.verifyToken();
        if (isValid) {
            UIManager.showDashboard();
            DataLoader.loadDashboardData();
        } else {
            UIManager.showLogin();
        }
    } else {
        UIManager.showLogin();
    }

    // Set up automatic data refresh
    dashboard.intervals.dashboardRefresh = setInterval(() => {
        if (dashboard.currentSection === 'dashboard' && dashboard.authToken) {
            DataLoader.loadDashboardData();
        }
    }, 300000); // Refresh every 5 minutes
});

// Global functions for window scope
window.logout = handleLogout;
window.refreshUsers = refreshUsers;
window.refreshPets = refreshPets;
window.refreshTransactions = refreshTransactions;
window.refreshTickets = refreshTickets;
window.refreshAds = refreshAds;
window.editUser = editUser;
window.editPet = editPet;
window.editAd = editAd;
window.viewTicket = viewTicket;