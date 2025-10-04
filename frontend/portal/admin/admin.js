// ===== HiPet Admin Portal JavaScript =====
// Modern ES6+ admin dashboard functionality

// ===== API CONFIGURATION =====
const API_CONFIG = {
    base: 'https://api.zewk.fun',
    endpoints: {
        // Authentication
        login: '/api/auth/login',
        
        // Admin endpoints (matching worker.js)
        adminDashboard: '/api/admin/dashboard',
        adminUsers: '/api/admin/users',
        adminPets: '/api/admin/pets',    
        adminTransactions: '/api/admin/transactions',
        
        // Support endpoints (matching worker.js)
        supportDashboard: '/api/support/dashboard',
        supportRooms: '/api/support/rooms',
        supportMessages: '/api/support/messages',
        supportChats: '/api/support/chats',
        supportTickets: '/api/support/tickets',
        supportUsers: '/api/support/users',
        supportReports: '/api/support/reports',
        supportStats: '/api/support/stats',
        supportKnowledge: '/api/support/knowledge',
        supportSystem: '/api/support/system',
        supportModeration: '/api/support/moderation',
        
        // Legacy endpoints for backward compatibility
        users: '/api/admin/users',
        pets: '/api/admin/pets',    
        transactions: '/api/admin/transactions',
        support: '/api/support/dashboard',
        system: '/api/support/system',
        reports: '/api/support/reports'
    }
};

// ===== ADMIN DASHBOARD CLASS =====
class AdminDashboard {
    constructor() {
        this.currentUser = null;
        this.currentSection = 'dashboard';
        this.charts = {};
        this.intervals = {};
        
        this.init();
    }
    
    // ===== INITIALIZATION =====
    async init() {
        await this.loadFonts();
        this.setupEventListeners();
        this.checkAuthentication();
        this.setupNotifications();
    }
    
    async loadFonts() {
        const link = document.createElement('link');
        link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap';
        link.rel = 'stylesheet';
        document.head.appendChild(link);
        
        const fontAwesome = document.createElement('link');
        fontAwesome.href = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css';
        fontAwesome.rel = 'stylesheet';
        document.head.appendChild(fontAwesome);
    }
    
    setupEventListeners() {
        // Login form
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        }
        
        // Password toggle
        const passwordToggle = document.getElementById('passwordToggle');
        if (passwordToggle) {
            passwordToggle.addEventListener('click', () => this.togglePassword());
        }
        
        // Sidebar navigation
        const sidebarItems = document.querySelectorAll('.sidebar-item');
        sidebarItems.forEach(item => {
            item.addEventListener('click', (e) => this.handleNavigation(e));
        });
        
        // Sidebar toggle for mobile
        const sidebarToggle = document.getElementById('sidebarToggle');
        if (sidebarToggle) {
            sidebarToggle.addEventListener('click', () => this.toggleSidebar());
        }
        
        // Close sidebar when clicking outside on mobile
        document.addEventListener('click', (e) => this.handleOutsideClick(e));
        
        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }
        
        // Search functionality
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => this.handleSearch(e.target.value));
        }
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboardShortcuts(e));
        
        // Window resize
        window.addEventListener('resize', () => this.handleResize());
        
        // Handle mobile orientation change
        window.addEventListener('orientationchange', () => {
            setTimeout(() => this.handleResize(), 100);
        });
    }
    
    // ===== AUTHENTICATION =====
    checkAuthentication() {
        const token = localStorage.getItem('admin_token');
        const user = localStorage.getItem('admin_user');
        
        if (token && user) {
            this.currentUser = JSON.parse(user);
            this.showDashboard();
        } else {
            this.showLogin();
        }
    }
    
    async handleLogin(e) {
        e.preventDefault();
        
        const loginBtn = document.getElementById('loginBtn');
        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        
        if (!username || !password) {
            this.showToast('Please enter both username and password', 'error');
            return;
        }
        
        this.setLoading(loginBtn, true);
        
        try {
            const response = await fetch(`${API_CONFIG.base}${API_CONFIG.endpoints.login}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    email: username,
                    password,
                    role: 'admin'
                })
            });
            
            const data = await response.json();
            
            if (response.ok && (data.success || data.token)) {
                localStorage.setItem('admin_token', data.token);
                localStorage.setItem('admin_user', JSON.stringify(data.user));
                this.currentUser = data.user;
                
                this.showToast('Login successful! Welcome back.', 'success');
                await this.delay(1000);
                this.showDashboard();
            } else {
                this.showToast(data.message || 'Invalid credentials', 'error');
            }
        } catch (error) {
            console.error('Login error:', error);
            this.showToast('Network error. Please try again.', 'error');
        } finally {
            this.setLoading(loginBtn, false);
        }
    }
    
    togglePassword() {
        const passwordInput = document.getElementById('password');
        const passwordToggle = document.getElementById('passwordToggle');
        const icon = passwordToggle.querySelector('i');
        
        if (passwordInput.type === 'password') {
            passwordInput.type = 'text';
            icon.className = 'fas fa-eye-slash';
        } else {
            passwordInput.type = 'password';
            icon.className = 'fas fa-eye';
        }
    }
    
    handleLogout() {
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
        this.currentUser = null;
        this.clearIntervals();
        this.showLogin();
        this.showToast('Logged out successfully', 'info');
    }
    
    // ===== UI MANAGEMENT =====
    showLogin() {
        this.hideLoading();
        document.getElementById('loginScreen').classList.remove('hidden');
        document.getElementById('dashboard').classList.add('hidden');
        document.getElementById('username').focus();
    }
    
    showDashboard() {
        this.hideLoading();
        document.getElementById('loginScreen').classList.add('hidden');
        document.getElementById('dashboard').classList.remove('hidden');
        
        this.updateUserInfo();
        this.loadDashboardData();
        this.startAutoRefresh();
    }
    
    showLoading() {
        document.getElementById('loadingOverlay').classList.remove('hidden');
    }
    
    hideLoading() {
        document.getElementById('loadingOverlay').classList.add('hidden');
    }
    
    setLoading(button, isLoading) {
        if (isLoading) {
            button.classList.add('loading');
            button.disabled = true;
        } else {
            button.classList.remove('loading');
            button.disabled = false;
        }
    }
    
    updateUserInfo() {
        if (this.currentUser) {
            const userName = document.getElementById('userName');
            const userRole = document.getElementById('userRole');
            
            if (userName) userName.textContent = this.currentUser.name || this.currentUser.username;
            if (userRole) userRole.textContent = this.currentUser.role || 'Admin';
        }
    }
    
    // ===== NAVIGATION =====
    handleNavigation(e) {
        e.preventDefault();
        
        const target = e.currentTarget;
        const section = target.dataset.section;
        
        if (section && section !== this.currentSection) {
            this.switchSection(section);
        }
    }
    
    switchSection(section) {
        // Update active sidebar item
        document.querySelectorAll('.sidebar-item').forEach(item => {
            item.classList.remove('active');
        });
        
        const activeItem = document.querySelector(`[data-section="${section}"]`);
        if (activeItem) {
            activeItem.classList.add('active');
        }
        
        // Hide all content sections
        document.querySelectorAll('.content-section').forEach(section => {
            section.classList.remove('active');
        });
        
        // Show target section
        const targetSection = document.getElementById(`${section}Section`);
        if (targetSection) {
            targetSection.classList.add('active');
            this.currentSection = section;
            this.loadSectionData(section);
        }
    }
    
    // ===== DATA LOADING =====
    async loadDashboardData() {
        try {
            this.showLoading();
            
            const [dashboardData, supportStats] = await Promise.all([
                this.fetchAdminDashboard(),
                this.fetchSupportStats()
            ]);
            
            this.updateDashboardStats(dashboardData, supportStats);
            this.initializeCharts();
            
        } catch (error) {
            console.error('Error loading dashboard data:', error);
            this.showToast('Error loading dashboard data', 'error');
        } finally {
            this.hideLoading();
        }
    }
    
    async loadSectionData(section) {
        switch (section) {
            case 'users':
                await this.loadUsersData();
                break;
            case 'pets':
                await this.loadPetsData();
                break;
            case 'transactions':
                await this.loadTransactionsData();
                break;
            case 'support':
                await this.loadSupportData();
                break;
            case 'system':
                await this.loadSystemData();
                break;
            case 'reports':
                await this.loadReportsData();
                break;
        }
    }
    
    // ===== API CALLS =====
    async apiCall(endpoint, options = {}) {
        const token = localStorage.getItem('admin_token');
        
        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        };
        
        const finalOptions = { ...defaultOptions, ...options };
        if (finalOptions.headers) {
            finalOptions.headers = { ...defaultOptions.headers, ...options.headers };
        }
        
        try {
            const response = await fetch(`${API_CONFIG.base}${endpoint}`, finalOptions);
            
            if (response.status === 401) {
                this.handleLogout();
                throw new Error('Authentication expired');
            }
            
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.error || 'API request failed');
            }
            
            return data;
        } catch (error) {
            console.error('API call error:', error);
            throw error;
        }
    }
    
    // ===== API METHODS - Admin Endpoints =====
    async fetchAdminDashboard() {
        return await this.apiCall(API_CONFIG.endpoints.adminDashboard);
    }
    
    async fetchUsers(summary = false) {
        return await this.apiCall(`${API_CONFIG.endpoints.adminUsers}${summary ? '?summary=true' : ''}`);
    }
    
    async fetchPets(summary = false) {
        return await this.apiCall(`${API_CONFIG.endpoints.adminPets}${summary ? '?summary=true' : ''}`);
    }
    
    async fetchTransactions(summary = false) {
        return await this.apiCall(`${API_CONFIG.endpoints.adminTransactions}${summary ? '?summary=true' : ''}`);
    }
    
    // ===== API METHODS - Support Endpoints =====
    async fetchSupportDashboard() {
        return await this.apiCall(API_CONFIG.endpoints.supportDashboard);
    }
    
    async fetchSupportStats() {
        return await this.apiCall(API_CONFIG.endpoints.supportStats);
    }
    
    async fetchSupportChats() {
        return await this.apiCall(API_CONFIG.endpoints.supportChats);
    }
    
    async fetchSupportTickets() {
        return await this.apiCall(API_CONFIG.endpoints.supportTickets);
    }
    
    async fetchSupportUsers() {
        return await this.apiCall(API_CONFIG.endpoints.supportUsers);
    }
    
    async fetchSupportReports() {
        return await this.apiCall(API_CONFIG.endpoints.supportReports);
    }
    
    // Legacy support method for backward compatibility
    async fetchSupport(summary = false) {
        return await this.apiCall(`${API_CONFIG.endpoints.support}${summary ? '?summary=true' : ''}`);
    }
    
    async fetchSystemStatus() {
        return await this.apiCall(`${API_CONFIG.endpoints.system}/status`);
    }
    
    async fetchReports(type = 'overview') {
        return await this.apiCall(`${API_CONFIG.endpoints.reports}?type=${type}`);
    }
    
    // ===== DASHBOARD STATS =====
    updateDashboardStats(dashboardData, supportStats) {
        // Handle admin dashboard data structure from worker.js
        const adminData = dashboardData || {};
        const supportData = supportStats || {};
        
        // Extract data from the correct structure
        const userStats = adminData.userStats || {};
        const petStats = adminData.petStats || {};
        const transactionStats = adminData.transactionStats || {};
        
        // Update stat cards with real data from admin dashboard
        this.updateStatCard('totalUsers', userStats.total_users || 0, 0);
        this.updateStatCard('totalPets', petStats.total_pets || 0, 0);
        this.updateStatCard('monthlyRevenue', transactionStats.total_revenue || 0, 0);
        this.updateStatCard('activeSessions', userStats.active_users || 0, 0);
        
        // Update header stats
        this.updateHeaderStats(userStats.active_users || 0, supportData.pendingTickets || 0);
    }
    
    updateStatCard(id, value, growth) {
        const card = document.getElementById(id);
        if (!card) return;
        
        const valueElement = card.querySelector('h3');
        const changeElement = card.querySelector('.stat-change');
        
        if (valueElement) {
            if (id === 'monthlyRevenue') {
                valueElement.textContent = `$${this.formatNumber(value)}`;
            } else {
                valueElement.textContent = this.formatNumber(value);
            }
        }
        
        if (changeElement && growth !== undefined) {
            const isPositive = growth >= 0;
            changeElement.textContent = `${isPositive ? '+' : ''}${growth.toFixed(1)}%`;
            changeElement.className = `stat-change ${isPositive ? 'positive' : 'negative'}`;
        }
    }
    
    updateHeaderStats(onlineUsers, pendingTickets) {
        const onlineElement = document.getElementById('onlineUsers');
        const ticketsElement = document.getElementById('pendingTickets');
        
        if (onlineElement) onlineElement.textContent = this.formatNumber(onlineUsers);
        if (ticketsElement) ticketsElement.textContent = this.formatNumber(pendingTickets);
    }
    
    // ===== CHARTS =====
    async initializeCharts() {
        // Load Chart.js
        if (!window.Chart) {
            await this.loadScript('https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.min.js');
        }
        
        // Initialize user growth chart
        this.initUserGrowthChart();
        
        // Initialize revenue chart
        this.initRevenueChart();
    }
    
    async initUserGrowthChart() {
        const ctx = document.getElementById('userGrowthChart');
        if (!ctx) return;
        
        try {
            const data = await this.fetchReports('user-growth');
            
            this.charts.userGrowth = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: data.labels || ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                    datasets: [{
                        label: 'New Users',
                        data: data.values || [120, 150, 180, 220, 280, 320],
                        borderColor: '#7c3aed',
                        backgroundColor: 'rgba(124, 58, 237, 0.1)',
                        borderWidth: 3,
                        fill: true,
                        tension: 0.4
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
                            beginAtZero: true,
                            grid: {
                                color: 'rgba(0, 0, 0, 0.05)'
                            }
                        },
                        x: {
                            grid: {
                                display: false
                            }
                        }
                    }
                }
            });
        } catch (error) {
            console.error('Error initializing user growth chart:', error);
        }
    }
    
    async initRevenueChart() {
        const ctx = document.getElementById('revenueChart');
        if (!ctx) return;
        
        try {
            const data = await this.fetchReports('revenue');
            
            this.charts.revenue = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: data.labels || ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                    datasets: [{
                        label: 'Revenue',
                        data: data.values || [8500, 12000, 15000, 18000, 22000, 25000],
                        backgroundColor: 'rgba(124, 58, 237, 0.8)',
                        borderColor: '#7c3aed',
                        borderWidth: 2,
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
                            beginAtZero: true,
                            grid: {
                                color: 'rgba(0, 0, 0, 0.05)'
                            },
                            ticks: {
                                callback: function(value) {
                                    return '$' + value.toLocaleString();
                                }
                            }
                        },
                        x: {
                            grid: {
                                display: false
                            }
                        }
                    }
                }
            });
        } catch (error) {
            console.error('Error initializing revenue chart:', error);
        }
    }
    
    // ===== DATA LOADING FOR SECTIONS =====
    async loadUsersData() {
        try {
            const data = await this.fetchUsers();
            this.renderUsersTable(data.users || []);
        } catch (error) {
            console.error('Error loading users data:', error);
            this.showToast('Error loading users data', 'error');
        }
    }
    
    async loadPetsData() {
        try {
            const data = await this.fetchPets();
            this.renderPetsTable(data.pets || []);
        } catch (error) {
            console.error('Error loading pets data:', error);
            this.showToast('Error loading pets data', 'error');
        }
    }
    
    async loadTransactionsData() {
        try {
            const data = await this.fetchTransactions();
            this.renderTransactionsTable(data.transactions || []);
        } catch (error) {
            console.error('Error loading transactions data:', error);
            this.showToast('Error loading transactions data', 'error');
        }
    }
    
    async loadSupportData() {
        try {
            const data = await this.fetchSupport();
            this.renderSupportTable(data.tickets || []);
        } catch (error) {
            console.error('Error loading support data:', error);
            this.showToast('Error loading support data', 'error');
        }
    }
    
    async loadSystemData() {
        try {
            const data = await this.fetchSystemStatus();
            this.renderSystemStatus(data);
        } catch (error) {
            console.error('Error loading system data:', error);
            this.showToast('Error loading system data', 'error');
        }
    }
    
    async loadReportsData() {
        // Reports section placeholder
        console.log('Loading reports data...');
    }
    
    // ===== TABLE RENDERING =====
    renderUsersTable(users) {
        const tbody = document.querySelector('#usersTable tbody');
        if (!tbody) return;
        
        tbody.innerHTML = users.map(user => `
            <tr>
                <td>${user.id}</td>
                <td>${user.name || user.username || 'N/A'}</td>
                <td>${user.email}</td>
                <td><span class="status-badge ${user.is_active ? 'active' : 'inactive'}">${user.is_active ? 'Active' : 'Inactive'}</span></td>
                <td>${new Date(user.created_at).toLocaleDateString()}</td>
                <td class="table-actions">
                    <button class="btn btn-sm btn-info" 
                            onclick="adminDashboard.toggleUserStatus(${user.id}, ${user.is_active})"
                            title="Toggle Status">
                        <i class="fas fa-toggle-${user.is_active ? 'on' : 'off'}"></i>
                    </button>
                    <button class="btn btn-sm btn-secondary" 
                            onclick="adminDashboard.editUser(${user.id})"
                            title="Edit User">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-sm btn-${user.is_verified ? 'success' : 'warning'}" 
                            onclick="adminDashboard.verifyUser(${user.id}, ${user.is_verified})"
                            title="${user.is_verified ? 'Verified' : 'Verify User'}">
                        <i class="fas fa-${user.is_verified ? 'check-circle' : 'check'}"></i>
                    </button>
                    <button class="btn btn-sm btn-danger" 
                            onclick="adminDashboard.deleteUser(${user.id})"
                            title="Delete User">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    }
    
    renderPetsTable(pets) {
        const tbody = document.querySelector('#petsTable tbody');
        if (!tbody) return;
        
        tbody.innerHTML = pets.map(pet => `
            <tr>
                <td>${pet.id}</td>
                <td>${pet.name}</td>
                <td>${pet.type}</td>
                <td>${pet.breed || 'Mixed'}</td>
                <td>${pet.seller_name || 'N/A'}</td>
                <td><span class="status-badge ${pet.status}">${pet.status}</span></td>
                <td class="table-actions">
                    <button class="btn btn-sm btn-info" 
                            onclick="adminDashboard.togglePetStatus(${pet.id}, '${pet.status}')"
                            title="Toggle Status">
                        <i class="fas fa-toggle-${pet.status === 'available' ? 'on' : 'off'}"></i>
                    </button>
                    <button class="btn btn-sm btn-secondary" 
                            onclick="adminDashboard.editPet(${pet.id})"
                            title="Edit Pet">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-sm btn-${pet.status === 'approved' ? 'success' : 'warning'}" 
                            onclick="adminDashboard.approvePet(${pet.id}, '${pet.status}')"
                            title="${pet.status === 'approved' ? 'Approved' : 'Approve Pet'}">
                        <i class="fas fa-${pet.status === 'approved' ? 'check-circle' : 'check'}"></i>
                    </button>
                    <button class="btn btn-sm btn-danger" 
                            onclick="adminDashboard.deletePet(${pet.id})"
                            title="Delete Pet">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    }
    
    renderTransactionsTable(transactions) {
        const tbody = document.querySelector('#transactionsTable tbody');
        if (!tbody) return;
        
        tbody.innerHTML = transactions.map(transaction => `
            <tr>
                <td>${transaction.id}</td>
                <td>${transaction.username}</td>
                <td>${transaction.type}</td>
                <td>$${transaction.amount.toFixed(2)}</td>
                <td><span class="status-badge ${transaction.status}">${transaction.status}</span></td>
                <td>${new Date(transaction.created_at).toLocaleDateString()}</td>
                <td>
                    <button class="btn btn-sm btn-secondary" onclick="adminDashboard.viewTransaction(${transaction.id})">
                        <i class="fas fa-eye"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    }
    
    renderSupportTable(tickets) {
        const tbody = document.querySelector('#supportTable tbody');
        if (!tbody) return;
        
        tbody.innerHTML = tickets.map(ticket => `
            <tr>
                <td>${ticket.id}</td>
                <td>${ticket.subject}</td>
                <td>${ticket.username}</td>
                <td><span class="priority-badge ${ticket.priority}">${ticket.priority}</span></td>
                <td><span class="status-badge ${ticket.status}">${ticket.status}</span></td>
                <td>${new Date(ticket.created_at).toLocaleDateString()}</td>
                <td>
                    <button class="btn btn-sm btn-secondary" onclick="adminDashboard.viewTicket(${ticket.id})">
                        <i class="fas fa-eye"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    }
    
    renderSystemStatus(data) {
        // Update system status indicators
        const statusItems = document.querySelectorAll('.status-item .status-value');
        
        if (data.database) {
            const dbStatus = document.querySelector('[data-status="database"]');
            if (dbStatus) {
                dbStatus.textContent = data.database.status;
                dbStatus.className = `status-value ${data.database.status.toLowerCase()}`;
            }
        }
        
        if (data.api) {
            const apiStatus = document.querySelector('[data-status="api"]');
            if (apiStatus) {
                apiStatus.textContent = data.api.status;
                apiStatus.className = `status-value ${data.api.status.toLowerCase()}`;
            }
        }
        
        if (data.storage) {
            const storageStatus = document.querySelector('[data-status="storage"]');
            if (storageStatus) {
                storageStatus.textContent = data.storage.status;
                storageStatus.className = `status-value ${data.storage.status.toLowerCase()}`;
            }
        }
    }
    
    // ===== ACTIONS =====
    async editUser(userId) {
        try {
            // Fetch user details first
            const userDetails = await this.apiCall(`${API_CONFIG.endpoints.adminUsers}/${userId}`);
            this.showUserEditModal(userDetails);
        } catch (error) {
            console.error('Edit user error:', error);
            this.showToast('Failed to load user details', 'error');
        }
    }
    
    showUserEditModal(user) {
        // Create modal HTML
        const modalHTML = `
            <div id="userEditModal" class="modal-overlay">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>Edit User - ${user.name}</h3>
                        <button class="modal-close" onclick="adminDashboard.closeModal('userEditModal')">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    <div class="modal-body">
                        <form id="userEditForm">
                            <input type="hidden" id="editUserId" value="${user.id}">
                            
                            <div class="form-group">
                                <label for="editUserName">Name</label>
                                <input type="text" id="editUserName" value="${user.name || ''}" required>
                            </div>
                            
                            <div class="form-group">
                                <label for="editUserEmail">Email</label>
                                <input type="email" id="editUserEmail" value="${user.email || ''}" required>
                            </div>
                            
                            <div class="form-group">
                                <label for="editUserPhone">Phone</label>
                                <input type="text" id="editUserPhone" value="${user.phone || ''}">
                            </div>
                            
                            <div class="form-group">
                                <label for="editUserRole">Role</label>
                                <select id="editUserRole">
                                    <option value="user" ${user.role === 'user' ? 'selected' : ''}>User</option>
                                    <option value="seller" ${user.role === 'seller' ? 'selected' : ''}>Seller</option>
                                    <option value="moderator" ${user.role === 'moderator' ? 'selected' : ''}>Moderator</option>
                                    <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
                                </select>
                            </div>
                            
                            <div class="form-group">
                                <label for="editUserTrustScore">Trust Score</label>
                                <input type="number" id="editUserTrustScore" value="${user.trust_score || 0}" min="0" max="100">
                            </div>
                            
                            <div class="form-group">
                                <label>
                                    <input type="checkbox" id="editUserActive" ${user.is_active ? 'checked' : ''}>
                                    Active
                                </label>
                            </div>
                            
                            <div class="form-group">
                                <label>
                                    <input type="checkbox" id="editUserVerified" ${user.is_verified ? 'checked' : ''}>
                                    Verified
                                </label>
                            </div>
                        </form>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" onclick="adminDashboard.closeModal('userEditModal')">
                            Cancel
                        </button>
                        <button type="button" class="btn btn-primary" onclick="adminDashboard.saveUserEdit()">
                            Save Changes
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        // Add modal to page
        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }
    
    async saveUserEdit() {
        const form = document.getElementById('userEditForm');
        const userId = document.getElementById('editUserId').value;
        
        const userData = {
            name: document.getElementById('editUserName').value,
            email: document.getElementById('editUserEmail').value,
            phone: document.getElementById('editUserPhone').value,
            role: document.getElementById('editUserRole').value,
            trust_score: parseFloat(document.getElementById('editUserTrustScore').value),
            is_active: document.getElementById('editUserActive').checked ? 1 : 0,
            is_verified: document.getElementById('editUserVerified').checked ? 1 : 0
        };
        
        try {
            await this.apiCall(`${API_CONFIG.endpoints.adminUsers}/${userId}`, {
                method: 'PUT',
                body: JSON.stringify(userData)
            });
            
            this.showToast('User updated successfully', 'success');
            this.closeModal('userEditModal');
            this.loadUsersData(); // Refresh users list
        } catch (error) {
            console.error('Save user edit error:', error);
            this.showToast('Failed to update user', 'error');
        }
    }
    
    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.remove();
        }
    }
    
    async deleteUser(userId) {
        if (confirm('Are you sure you want to delete this user?')) {
            try {
                await this.apiCall(`${API_CONFIG.endpoints.adminUsers}/${userId}/status`, {
                    method: 'PUT',
                    body: JSON.stringify({ status: 'deleted' })
                });
                this.showToast('User deleted successfully', 'success');
                this.loadUsersData(); // Refresh users list
            } catch (error) {
                console.error('Delete user error:', error);
                this.showToast('Failed to delete user', 'error');
            }
        }
    }
    
    async editPet(petId) {
        console.log('Edit pet:', petId);
        // TODO: Implement pet edit modal
        this.showToast(`Edit pet ${petId} - Feature coming soon`, 'info');
    }
    
    async deletePet(petId) {
        if (confirm('Are you sure you want to delete this pet?')) {
            try {
                await this.apiCall(`${API_CONFIG.endpoints.adminPets}/${petId}/status`, {
                    method: 'PUT',
                    body: JSON.stringify({ status: 'deleted' })
                });
                this.showToast('Pet deleted successfully', 'success');
                this.loadPetsData(); // Refresh pets list
            } catch (error) {
                console.error('Delete pet error:', error);
                this.showToast('Failed to delete pet', 'error');
            }
        }
    }
    
    async toggleUserStatus(userId, currentActive) {
        const newStatus = currentActive ? 0 : 1;
        try {
            await this.apiCall(`${API_CONFIG.endpoints.adminUsers}/${userId}/status`, {
                method: 'PUT',
                body: JSON.stringify({ is_active: newStatus })
            });
            this.showToast(`User ${newStatus ? 'activated' : 'deactivated'} successfully`, 'success');
            this.loadUsersData(); // Refresh users list
        } catch (error) {
            console.error('Toggle user status error:', error);
            this.showToast('Failed to update user status', 'error');
        }
    }
    
    async verifyUser(userId, currentVerified) {
        const newVerified = currentVerified ? 0 : 1;
        try {
            await this.apiCall(`${API_CONFIG.endpoints.adminUsers}/${userId}/status`, {
                method: 'PUT',
                body: JSON.stringify({ is_verified: newVerified })
            });
            this.showToast(`User ${newVerified ? 'verified' : 'unverified'} successfully`, 'success');
            this.loadUsersData(); // Refresh users list
        } catch (error) {
            console.error('Verify user error:', error);
            this.showToast('Failed to verify user', 'error');
        }
    }
    
    async togglePetStatus(petId, currentStatus) {
        const newStatus = currentStatus === 'available' ? 'unavailable' : 'available';
        try {
            await this.apiCall(`${API_CONFIG.endpoints.adminPets}/${petId}/status`, {
                method: 'PUT',
                body: JSON.stringify({ status: newStatus })
            });
            this.showToast(`Pet status updated successfully`, 'success');
            this.loadPetsData(); // Refresh pets list
        } catch (error) {
            console.error('Toggle pet status error:', error);
            this.showToast('Failed to update pet status', 'error');
        }
    }
    
    async approvePet(petId, currentStatus) {
        const newStatus = currentStatus === 'approved' ? 'pending' : 'approved';
        try {
            await this.apiCall(`${API_CONFIG.endpoints.adminPets}/${petId}/status`, {
                method: 'PUT',
                body: JSON.stringify({ status: newStatus })
            });
            this.showToast(`Pet ${newStatus === 'approved' ? 'approved' : 'unapproved'} successfully`, 'success');
            this.loadPetsData(); // Refresh pets list
        } catch (error) {
            console.error('Approve pet error:', error);
            this.showToast('Failed to approve pet', 'error');
        }
    }
    
    viewTransaction(transactionId) {
        console.log('View transaction:', transactionId);
        // TODO: Implement transaction detail modal
        this.showToast(`View transaction ${transactionId} - Feature coming soon`, 'info');
    }
    
    viewTicket(ticketId) {
        console.log('View ticket:', ticketId);
        this.showToast('View ticket functionality coming soon', 'info');
    }
    
    // ===== SEARCH =====
    handleSearch(query) {
        console.log('Search query:', query);
        // Implement search functionality based on current section
    }
    
    // ===== NOTIFICATIONS =====
    setupNotifications() {
        const container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    
    showToast(message, type = 'info') {
        const container = document.querySelector('.toast-container');
        if (!container) return;
        
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <div class="toast-content">
                <i class="fas fa-${this.getToastIcon(type)}"></i>
                <span>${message}</span>
            </div>
            <button class="toast-close">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        // Add styles
        this.applyToastStyles(toast, type);
        
        container.appendChild(toast);
        
        // Auto remove
        setTimeout(() => {
            this.removeToast(toast);
        }, 5000);
        
        // Close button
        toast.querySelector('.toast-close').addEventListener('click', () => {
            this.removeToast(toast);
        });
    }
    
    applyToastStyles(toast, type) {
        const colors = {
            success: '#059669',
            error: '#dc2626',
            warning: '#d97706',
            info: '#0284c7'
        };
        
        Object.assign(toast.style, {
            background: 'white',
            border: `1px solid ${colors[type]}`,
            borderLeft: `4px solid ${colors[type]}`,
            borderRadius: '8px',
            padding: '16px',
            marginBottom: '8px',
            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            minWidth: '300px',
            animation: 'slideInRight 0.3s ease-out'
        });
        
        toast.querySelector('.toast-content').style.cssText = `
            display: flex;
            align-items: center;
            gap: 8px;
            color: ${colors[type]};
            font-weight: 500;
        `;
        
        toast.querySelector('.toast-close').style.cssText = `
            background: none;
            border: none;
            color: #64748b;
            cursor: pointer;
            padding: 4px;
            border-radius: 4px;
        `;
    }
    
    removeToast(toast) {
        toast.style.animation = 'slideOutRight 0.3s ease-out';
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }
    
    getToastIcon(type) {
        const icons = {
            success: 'check-circle',
            error: 'exclamation-circle',
            warning: 'exclamation-triangle',
            info: 'info-circle'
        };
        return icons[type] || 'info-circle';
    }
    
    // ===== AUTO REFRESH =====
    startAutoRefresh() {
        // Refresh dashboard data every 30 seconds
        this.intervals.dashboard = setInterval(() => {
            if (this.currentSection === 'dashboard') {
                this.loadDashboardData();
            }
        }, 30000);
        
        // Refresh current section data every 60 seconds
        this.intervals.section = setInterval(() => {
            this.loadSectionData(this.currentSection);
        }, 60000);
    }
    
    clearIntervals() {
        Object.values(this.intervals).forEach(interval => {
            clearInterval(interval);
        });
        this.intervals = {};
    }
    
    // ===== KEYBOARD SHORTCUTS =====
    handleKeyboardShortcuts(e) {
        if (e.ctrlKey || e.metaKey) {
            switch (e.key) {
                case '1':
                    e.preventDefault();
                    this.switchSection('dashboard');
                    break;
                case '2':
                    e.preventDefault();
                    this.switchSection('users');
                    break;
                case '3':
                    e.preventDefault();
                    this.switchSection('pets');
                    break;
                case '4':
                    e.preventDefault();
                    this.switchSection('transactions');
                    break;
                case '5':
                    e.preventDefault();
                    this.switchSection('support');
                    break;
            }
        }
        
        if (e.key === 'Escape') {
            // Close any open modals or overlays
            this.closeSidebar();
        }
    }
    
    // ===== MOBILE NAVIGATION =====
    toggleSidebar() {
        const sidebar = document.querySelector('.sidebar');
        const overlay = document.querySelector('.sidebar-overlay');
        
        if (sidebar) {
            sidebar.classList.toggle('active');
            
            // Create or remove overlay for mobile
            if (sidebar.classList.contains('active')) {
                if (!overlay) {
                    const newOverlay = document.createElement('div');
                    newOverlay.className = 'sidebar-overlay';
                    newOverlay.addEventListener('click', () => this.closeSidebar());
                    document.body.appendChild(newOverlay);
                }
            } else {
                if (overlay) {
                    overlay.remove();
                }
            }
        }
    }
    
    closeSidebar() {
        const sidebar = document.querySelector('.sidebar');
        const overlay = document.querySelector('.sidebar-overlay');
        
        if (sidebar) {
            sidebar.classList.remove('active');
        }
        if (overlay) {
            overlay.remove();
        }
    }
    
    handleOutsideClick(e) {
        const sidebar = document.querySelector('.sidebar');
        const sidebarToggle = document.getElementById('sidebarToggle');
        
        // Close sidebar if clicking outside on mobile
        if (window.innerWidth <= 768 && 
            sidebar && 
            sidebar.classList.contains('active') &&
            !sidebar.contains(e.target) &&
            !sidebarToggle.contains(e.target)) {
            this.closeSidebar();
        }
    }
    
    // ===== RESPONSIVE HANDLING =====
    handleResize() {
        const sidebar = document.querySelector('.sidebar');
        const overlay = document.querySelector('.sidebar-overlay');
        
        // Reset sidebar state on desktop
        if (window.innerWidth > 768) {
            if (sidebar) {
                sidebar.classList.remove('active');
            }
            if (overlay) {
                overlay.remove();
            }
        }
        
        // Resize charts if they exist
        Object.values(this.charts).forEach(chart => {
            if (chart && typeof chart.resize === 'function') {
                chart.resize();
            }
        });
    }
    
    // ===== SEARCH =====
    handleSearch(query) {
        console.log('Search query:', query);
        // TODO: Implement real search functionality
        if (query.length > 2) {
            this.showToast(`Searching for: ${query}`, 'info');
        }
    }
    
    // ===== UTILITY METHODS =====
    formatNumber(num) {
        if (num >= 1000000) {
            return (num / 1000000).toFixed(1) + 'M';
        } else if (num >= 1000) {
            return (num / 1000).toFixed(1) + 'K';
        }
        return num.toString();
    }
    
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    
    async loadScript(src) {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = src;
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        });
    }
}

// ===== INITIALIZATION =====
let adminDashboard;

document.addEventListener('DOMContentLoaded', () => {
    adminDashboard = new AdminDashboard();
});

// ===== TOAST ANIMATIONS CSS =====
const toastStyles = document.createElement('style');
toastStyles.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
    
    .toast-container {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 1100;
    }
    
    .status-badge, .priority-badge {
        padding: 4px 8px;
        border-radius: 12px;
        font-size: 0.75rem;
        font-weight: 500;
        text-transform: uppercase;
    }
    
    .status-badge.active, .status-badge.online {
        background: rgba(5, 150, 105, 0.1);
        color: #059669;
    }
    
    .status-badge.inactive, .status-badge.offline {
        background: rgba(220, 38, 38, 0.1);
        color: #dc2626;
    }
    
    .status-badge.pending {
        background: rgba(217, 119, 6, 0.1);
        color: #d97706;
    }
    
    .priority-badge.high {
        background: rgba(220, 38, 38, 0.1);
        color: #dc2626;
    }
    
    .priority-badge.medium {
        background: rgba(217, 119, 6, 0.1);
        color: #d97706;
    }
    
    .priority-badge.low {
        background: rgba(5, 150, 105, 0.1);
        color: #059669;
    }
`;
document.head.appendChild(toastStyles);

// ===== GLOBAL ERROR HANDLING =====
window.addEventListener('error', (e) => {
    console.error('Global error:', e.error);
    if (window.adminDashboard) {
        adminDashboard.showToast('An unexpected error occurred', 'error');
    }
});

window.addEventListener('unhandledrejection', (e) => {
    console.error('Unhandled promise rejection:', e.reason);
    if (window.adminDashboard) {
        adminDashboard.showToast('An unexpected error occurred', 'error');
    }
});

// ===== EXPORT FOR GLOBAL ACCESS =====
window.AdminDashboard = AdminDashboard;