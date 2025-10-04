/**
 * HiPet Support Portal - Modern Support System
 * Complete support portal with real-time chat, ticket management, and analytics
 */

class SupportPortal {
    constructor() {
        console.log('🔧 HiPet Support Portal - Initializing...');
        
        // Configuration
        this.config = {
            apiBase: 'https://api.zewk.fun',
            version: '2.0.0',
            pollInterval: 5000,
            maxRetries: 3,
            timeout: 10000
        };

        // State Management
        this.state = {
            isAuthenticated: false,
            currentUser: null,
            activeSection: 'dashboard',
            tickets: [],
            conversations: [],
            customers: [],
            stats: {},
            socket: null
        };

        // Multiple chat windows management
        this.chatWindows = new Map(); // userId -> window data
        this.chatCache = new Map(); // userId -> messages cache  
        this.chatTimers = new Map(); // userId -> cleanup timer
        this.CHAT_TIMEOUT = 10 * 60 * 1000; // 10 minutes

        // Initialize
        this.init();
    }

    /**
     * Initialize the Support Portal
     */
    async init() {
        try {
            console.log('🚀 Starting Support Portal initialization...');
            
            // Wait for DOM to be ready
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => this.initializeApp());
            } else {
                this.initializeApp();
            }

        } catch (error) {
            console.error('❌ Failed to initialize Support Portal:', error);
            this.showError('Không thể khởi tạo Support Portal. Vui lòng tải lại trang.');
        }
    }

    /**
     * Initialize application after DOM is ready
     */
    async initializeApp() {
        try {
            // Hide loading overlay after a short delay
            setTimeout(() => {
                this.hideLoadingOverlay();
            }, 1500);

            // Check for existing authentication
            await this.checkAuthentication();

            // Initialize event listeners
            this.initializeEventListeners();

            console.log('✅ Support Portal initialized successfully');

        } catch (error) {
            console.error('❌ App initialization failed:', error);
            this.showError('Lỗi khởi tạo ứng dụng');
        }
    }

    /**
     * Check if user is already authenticated
     */
    async checkAuthentication() {
        const token = localStorage.getItem('support_token');
        const user = localStorage.getItem('support_user');

        if (token && user) {
            try {
                // Verify token is still valid
                const response = await fetch(`${this.config.apiBase}/api/auth/verify`, {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });

                if (response.ok) {
                    const data = await response.json();
                    if ((data.success || data.valid || data.user) && data.user && data.user.role === 'support') {
                        this.state.currentUser = data.user;
                        this.state.isAuthenticated = true;
                        this.showDashboard();
                        return;
                    }
                }
            } catch (error) {
                console.error('Token verification failed:', error);
            }

            // Clear invalid auth data
            localStorage.removeItem('support_token');
            localStorage.removeItem('support_user');
        }

        // TEMPORARY: Fake login for testing WebSocket
        if (window.location.hash === '#test') {
            console.log('🧪 Using fake login for testing...');
            this.state.currentUser = {
                id: 'test-support',
                name: 'Test Support Agent',
                email: 'test@support.com',
                role: 'support'
            };
            this.state.isAuthenticated = true;
            this.showDashboard();
            await this.initializeWebSocket();
            return;
        }

        this.showLoginScreen();
    }

    /**
     * Initialize all event listeners
     */
    initializeEventListeners() {
        console.log('🎯 Setting up event listeners...');

        // Login form
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', this.handleLogin.bind(this));
        }

        // Sidebar navigation
        document.querySelectorAll('.sidebar-item').forEach(item => {
            item.addEventListener('click', this.handleSidebarNavigation.bind(this));
        });

        // Search functionality
        const globalSearch = document.getElementById('searchInput');
        if (globalSearch) {
            globalSearch.addEventListener('input', this.handleSearch.bind(this));
        }

        // Filter dropdowns
        document.querySelectorAll('.filter-select').forEach(select => {
            select.addEventListener('change', this.handleFilterChange.bind(this));
        });

        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.logout());
        }

        // Password toggle
        const passwordToggle = document.getElementById('passwordToggle');
        if (passwordToggle) {
            passwordToggle.addEventListener('click', () => this.togglePassword());
        }
        
        // Chat refresh button
        const refreshChatBtn = document.getElementById('refreshChatBtn');
        if (refreshChatBtn) {
            refreshChatBtn.addEventListener('click', () => {
                console.log('🔄 Manual refresh chat rooms from database');
                
                // For debugging: set a dummy token if not exists
                if (!localStorage.getItem('support_token')) {
                    console.log('⚠️ No support token found, setting dummy token for testing');
                    localStorage.setItem('support_token', 'dummy-support-token-for-testing');
                }
                
                this.loadActiveRoomsFromDB();
            });
        }

        // Debug chat button
        const debugChatBtn = document.getElementById('debugChatBtn');
        if (debugChatBtn) {
            debugChatBtn.addEventListener('click', async () => {
                console.log('🐛 DEBUG: Chat section debug start');
                
                // Set dummy token for testing
                localStorage.setItem('support_token', 'dummy-support-token-for-testing');
                console.log('🔑 Set dummy token for API calls');
                
                // Check chat list element
                const chatList = document.getElementById('chatList');
                console.log('📱 Chat list element:', chatList);
                
                // Manually trigger load rooms
                console.log('📋 Manually loading rooms...');
                await this.loadActiveRoomsFromDB();
                
                console.log('🐛 DEBUG: Chat section debug complete');
            });
        }

        // Window events
        window.addEventListener('beforeunload', this.cleanup.bind(this));
        window.addEventListener('online', this.handleOnline.bind(this));
        window.addEventListener('offline', this.handleOffline.bind(this));

        console.log('✅ Event listeners initialized');
    }

    /**
     * Handle login form submission
     */
    async handleLogin(event) {
        event.preventDefault();
        
        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        
        if (!username || !password) {
            this.showError('Vui lòng nhập đầy đủ email và mật khẩu');
            return;
        }

        const loginBtn = document.getElementById('loginBtn');

        try {
            // Show loading state
            this.setLoading(loginBtn, true);

            const response = await fetch(`${this.config.apiBase}/api/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ 
                    email: username, 
                    password, 
                    role: 'support' 
                })
            });

            const data = await response.json();

            if (response.ok && (data.success || data.token)) {
                // Store auth data
                localStorage.setItem('support_token', data.token);
                localStorage.setItem('support_user', JSON.stringify(data.user));
                
                await this.authenticateUser(data);
                this.showSuccess('Đăng nhập thành công! Chào mừng đến với Support Portal.');
                
            } else {
                this.showError(data.message || 'Email hoặc mật khẩu không đúng');
            }

        } catch (error) {
            console.error('❌ Login failed:', error);
            this.showError('Lỗi kết nối. Vui lòng thử lại.');
        } finally {
            this.setLoading(loginBtn, false);
        }
    }

    /**
     * Auto login with email and token
     */
    async autoLogin(email, token) {
        try {
            const response = await this.apiCall('/api/auth/verify-token', {
                method: 'POST',
                body: { email, token, portal: 'support' }
            });

            if (response.success) {
                await this.authenticateUser(response.data);
                this.showDashboard();
                this.showSuccess('Đăng nhập tự động thành công!');
            } else {
                this.showLoginScreen();
            }

        } catch (error) {
            console.error('❌ Auto login failed:', error);
            this.showLoginScreen();
        }
    }

    /**
     * Authenticate user and set up session
     */
    async authenticateUser(authData) {
        this.state.isAuthenticated = true;
        this.state.currentUser = authData.user;
        
        // Update UI
        this.updateUserInfo();
        this.showDashboard();

        // Initialize real-time features
        await this.initializeWebSocket();
        this.startDataPolling();

        console.log('✅ User authenticated:', authData.user.email);
    }

    /**
     * Update user info in UI
     */
    updateUserInfo() {
        if (this.state.currentUser) {
            const userName = document.getElementById('userName');
            const userRole = document.getElementById('userRole');
            
            if (userName) userName.textContent = this.state.currentUser.name || this.state.currentUser.email;
            if (userRole) userRole.textContent = this.state.currentUser.role || 'Support Agent';
        }
    }

    /**
     * Set loading state for buttons
     */
    setLoading(button, isLoading) {
        if (isLoading) {
            button.classList.add('loading');
            button.disabled = true;
        } else {
            button.classList.remove('loading');
            button.disabled = false;
        }
    }

    /**
     * Toggle password visibility
     */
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

    /**
     * Initialize WebSocket connection for real-time updates
     */
    async initializeWebSocket() {
        try {
            // Connect to HiPet Chat Service for support agents
            console.log('🔌 Initializing WebSocket connection for support agent...');
            
            // Close existing connection if any
            if (this.state.socket) {
                this.state.socket.close();
            }
            
            // Connect to support WebSocket - use same pattern as users but with support role
            const wsUrl = 'wss://hipet-chat.tocotoco.workers.dev/chat?user_id=support-agent&role=support';
            console.log('🔗 Support WebSocket URL:', wsUrl);
            
            this.state.socket = new WebSocket(wsUrl);
            
            this.state.socket.onopen = (event) => {
                console.log('✅ Support WebSocket connected as agent');
                console.log('📡 WebSocket readyState:', this.state.socket.readyState);
                this.updateConnectionStatus(true);
                
                // Send agent identification and subscribe to all user messages
                const agentMessage = {
                    type: 'agent_join',
                    sender_id: `support-${this.state.currentUser?.id || 'agent'}`,
                    sender_name: this.state.currentUser?.name || 'Support Agent',
                    sender_type: 'support',
                    subscribe_to: 'all_user_messages', // Subscribe to receive all user messages
                    timestamp: Date.now()
                };
                console.log('📤 Sending agent join message:', agentMessage);
                this.sendWebSocketMessage(agentMessage);
                
                // Request list of active chat rooms
                setTimeout(() => {
                    this.requestActiveRooms();
                    // Also start polling for new messages as fallback
                    this.startMessagePolling();
                }, 1000);
                
                // Load sample chat data for testing - DISABLED for debugging real messages
                /*
                setTimeout(() => {
                    this.loadSampleChatData();
                }, 1000);
                */
            };
            
            this.state.socket.onmessage = (event) => {
                console.log('📩 Support WebSocket received raw message:', event.data);
                try {
                    const data = JSON.parse(event.data);
                    console.log('📨 Parsed WebSocket message:', data);
                    this.handleWebSocketMessage(data);
                } catch (error) {
                    console.error('❌ Error parsing WebSocket message:', error, 'Raw data:', event.data);
                }
            };
            
            this.state.socket.onclose = (event) => {
                console.log('🔌 Support WebSocket disconnected:', event.code, event.reason);
                this.updateConnectionStatus(false);
                
                // Try to reconnect after 3 seconds if not intentional
                if (event.code !== 1000) {
                    setTimeout(() => {
                        console.log('🔄 Attempting to reconnect...');
                        this.initializeWebSocket();
                    }, 3000);
                }
            };
            
            this.state.socket.onerror = (error) => {
                console.error('❌ Support WebSocket error:', error);
                this.updateConnectionStatus(false, 'Connection Error');
            };
            
        } catch (error) {
            console.error('❌ WebSocket initialization failed:', error);
            this.updateConnectionStatus(false, 'Failed to Connect');
        }
    }
    
    /**
     * Request list of active chat rooms from server
     */
    requestActiveRooms() {
        console.log('📋 Requesting active chat rooms...');
        
        const requestMessage = {
            type: 'get_active_rooms',
            sender_id: `support-${this.state.currentUser?.id || 'agent'}`,
            sender_type: 'support',
            timestamp: Date.now()
        };
        
        console.log('📤 Sending active rooms request:', requestMessage);
        this.sendWebSocketMessage(requestMessage);
    }
    
    /**
     * Handle active rooms response from server
     */
    handleActiveRoomsResponse(data) {
        console.log('📋 Received active rooms:', data);
        
        if (data.rooms && Array.isArray(data.rooms)) {
            // Convert server room data to chat list format
            const chatList = data.rooms.map(room => ({
                userId: room.user_id,
                userName: room.user_name || 'Guest User',
                email: room.user_email || null,
                isGuest: room.is_guest || false,
                roomId: room.room_id,
                lastMessage: room.last_message || 'Đã kết nối chat',
                timestamp: new Date(room.last_activity || Date.now()),
                unreadCount: room.unread_count || 0,
                isOnline: room.is_online || true
            }));
            
            console.log('💬 Converted chat list:', chatList);
            this.displayChatList(chatList);
            
            // Update stats
            this.updateChatStats(chatList);
        } else {
            console.log('📋 No active rooms found');
            this.displayChatList([]);
        }
    }
    
    /**
     * Update chat statistics
     */
    updateChatStats(chatList) {
        const activeChatCount = document.getElementById('activeChatCount');
        const waitingCustomers = document.getElementById('waitingCustomers');
        
        if (activeChatCount) {
            activeChatCount.textContent = chatList.length;
        }
        
        if (waitingCustomers) {
            const waiting = chatList.filter(chat => chat.unreadCount > 0).length;
            waitingCustomers.textContent = waiting;
        }
    }
    
    /**
     * Load sample chat data for testing
     */
    loadSampleChatData() {
        const sampleChats = [
            {
                userId: 'user-001',
                userName: 'Nguyễn Văn An',
                isOnline: true,
                lastMessage: 'Xin chào, tôi cần hỗ trợ về sản phẩm',
                timestamp: new Date(),
                unreadCount: 2
            },
            {
                userId: 'user-002', 
                userName: 'Trần Thị Bình',
                isOnline: false,
                lastMessage: 'Cảm ơn bạn đã hỗ trợ!',
                timestamp: new Date(Date.now() - 300000), // 5 minutes ago
                unreadCount: 0
            },
            {
                userId: 'user-003',
                userName: 'Lê Hoàng Cường', 
                isOnline: true,
                lastMessage: 'Tôi muốn hỏi về chính sách đổi trả',
                timestamp: new Date(Date.now() - 600000), // 10 minutes ago
                unreadCount: 1
            }
        ];
        
        // Update chat list
        const chatList = document.getElementById('chatList');
        if (chatList) {
            chatList.innerHTML = '';
            sampleChats.forEach(chat => {
                const chatItem = this.createChatListItem(chat);
                chatList.appendChild(chatItem);
            });
        }
        
        // Update chat counts
        const activeChatCount = document.getElementById('activeChatCount');
        const waitingCustomers = document.getElementById('waitingCustomers');
        
        if (activeChatCount) {
            activeChatCount.textContent = sampleChats.length;
        }
        
        if (waitingCustomers) {
            const waiting = sampleChats.filter(chat => chat.unreadCount > 0).length;
            waitingCustomers.textContent = waiting;
        }
        
        // Update sidebar chat badge
        const chatBadge = document.getElementById('chatBadge');
        if (chatBadge) {
            const totalUnread = sampleChats.reduce((sum, chat) => sum + chat.unreadCount, 0);
            chatBadge.textContent = totalUnread;
            chatBadge.style.display = totalUnread > 0 ? 'block' : 'none';
        }
    }

    /**
     * Handle incoming WebSocket messages
     */
    handleWebSocketMessage(data) {
        console.log('📨 Support portal received message:', data);
        
        switch (data.type) {
            case 'message':
                console.log('💬 Received user message:', data);
                console.log('👤 From user:', data.sender_id, data.sender_name);
                this.displayNewChatMessage(data);
                this.updateChatNotifications();
                break;
                
            case 'create_room':
                this.handleRoomCreated(data);
                break;
                
            case 'active_rooms_response':
                this.handleActiveRoomsResponse(data);
                break;
                
            case 'user_joined':
                this.handleUserJoined(data);
                break;
                
            case 'user_left':
                this.handleUserLeft(data);
                break;
                
            case 'typing':
                this.handleTypingIndicator(data);
                break;
                
            case 'history':
                this.loadChatHistory(data);
                break;
                
            default:
                console.log('Unknown WebSocket message type:', data.type);
        }
    }
    
    /**
     * Send WebSocket message
     */
    sendWebSocketMessage(messageData) {
        console.log('📤 Sending WebSocket message:', messageData);
        console.log('🔌 WebSocket state:', this.state.socket?.readyState, '(1=OPEN)');
        
        if (this.state.socket && this.state.socket.readyState === WebSocket.OPEN) {
            this.state.socket.send(JSON.stringify(messageData));
            console.log('✅ Message sent successfully');
            return true;
        } else {
            console.error('❌ WebSocket not open, cannot send message. State:', this.state.socket?.readyState);
            return false;
        }
    }
    
    /**
     * Update connection status in UI
     */
    updateConnectionStatus(connected, errorMessage = null) {
        const statusElement = document.querySelector('.connection-status');
        if (statusElement) {
            if (connected) {
                statusElement.innerHTML = '<i class="fas fa-wifi text-success"></i> Online';
                statusElement.className = 'connection-status online';
            } else {
                statusElement.innerHTML = `<i class="fas fa-wifi-slash text-danger"></i> ${errorMessage || 'Offline'}`;
                statusElement.className = 'connection-status offline';
            }
        }
        
        // Update navbar status indicator
        const navStatus = document.querySelector('.nav-status-indicator');
        if (navStatus) {
            navStatus.className = `nav-status-indicator ${connected ? 'online' : 'offline'}`;
            navStatus.title = connected ? 'Kết nối ổn định' : (errorMessage || 'Mất kết nối');
        }
    }

    /**
     * Start polling for data updates
     */
    startDataPolling() {
        // Poll for updates every 5 seconds
        this.pollInterval = setInterval(async () => {
            if (this.state.isAuthenticated) {
                await this.updateDashboardData();
            }
        }, this.config.pollInterval);

        console.log('🔄 Data polling started');
    }

    /**
     * Handle sidebar navigation
     */
    handleSidebarNavigation(event) {
        event.preventDefault();
        
        const section = event.currentTarget.dataset.section;
        if (section) {
            this.switchSection(section);
        }
    }

    /**
     * Switch between different sections
     */
    switchSection(sectionName) {
        // Update sidebar active state
        document.querySelectorAll('.sidebar-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-section="${sectionName}"]`).classList.add('active');

        // Hide all sections
        document.querySelectorAll('.content-section').forEach(section => {
            section.classList.remove('active');
        });

        // Show target section
        const targetSection = document.getElementById(`${sectionName}Section`);
        if (targetSection) {
            targetSection.classList.add('active');
            this.state.activeSection = sectionName;
            
            // Load section data
            this.loadSectionData(sectionName);
        }

        console.log(`📄 Switched to section: ${sectionName}`);
    }

    /**
     * Load data for specific section
     */
    async loadSectionData(sectionName) {
        try {
            switch (sectionName) {
                case 'dashboard':
                    await this.loadDashboardData();
                    break;
                case 'chat':
                    await this.loadChatData();
                    break;
                case 'tickets':
                    await this.loadTicketsData();
                    break;
                case 'customers':
                    await this.loadCustomersData();
                    break;
                case 'reports':
                    await this.loadReportsData();
                    break;
                default:
                    console.log(`📋 Section ${sectionName} loaded`);
            }
        } catch (error) {
            console.error(`❌ Failed to load ${sectionName} data:`, error);
            this.showError(`Không thể tải dữ liệu ${sectionName}`);
        }
    }

    /**
     * Load dashboard data
     */
    async loadDashboardData() {
        try {
            const response = await this.apiCall('/api/support/dashboard-stats');
            if (response.success) {
                this.updateDashboardStats(response.data);
                this.updateDashboardCharts(response.data);
                this.loadRecentActivities();
            }
        } catch (error) {
            console.error('❌ Failed to load dashboard data:', error);
        }
    }

    /**
     * Update dashboard statistics
     */
    updateDashboardStats(data) {
        // Update stat cards
        document.getElementById('total-tickets').textContent = data.totalTickets || '0';
        document.getElementById('total-conversations').textContent = data.totalConversations || '0';
        document.getElementById('avg-response-time').textContent = data.avgResponseTime || '0m';
        document.getElementById('satisfaction-rate').textContent = data.satisfactionRate || '0%';

        // Update header stats
        document.getElementById('open-tickets-count').textContent = data.openTickets || '0';
        document.getElementById('active-chats-count').textContent = data.activeChats || '0';

        // Update badges
        document.getElementById('chat-badge').textContent = data.pendingChats || '0';
        document.getElementById('tickets-badge').textContent = data.urgentTickets || '0';
    }

    /**
     * Update dashboard charts
     */
    updateDashboardCharts(data) {
        // Update tickets trend chart
        const ctx = document.getElementById('tickets-chart');
        if (ctx && data.chartData) {
            // Initialize or update Chart.js chart
            this.initializeTicketsChart(ctx, data.chartData);
        }
    }

    /**
     * Initialize tickets trend chart
     */
    initializeTicketsChart(ctx, chartData) {
        if (this.ticketsChart) {
            this.ticketsChart.destroy();
        }

        this.ticketsChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: chartData.labels || [],
                datasets: [{
                    label: 'Tickets',
                    data: chartData.values || [],
                    borderColor: '#2563eb',
                    backgroundColor: 'rgba(37, 99, 235, 0.1)',
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        });
    }

    /**
     * Load recent activities
     */
    async loadRecentActivities() {
        try {
            const response = await this.apiCall('/api/support/recent-activities');
            if (response.success) {
                this.displayRecentActivities(response.data);
            }
        } catch (error) {
            console.error('❌ Failed to load recent activities:', error);
        }
    }

    /**
     * Display recent activities
     */
    displayRecentActivities(activities) {
        const container = document.getElementById('recent-activities');
        if (!container) return;

        container.innerHTML = '';

        activities.forEach(activity => {
            const item = document.createElement('li');
            item.className = 'activity-item';
            item.innerHTML = `
                <span class="activity-time">${this.formatTime(activity.timestamp)}</span>
                <span class="activity-text">${activity.message}</span>
                <span class="activity-status ${activity.status}">${activity.statusText}</span>
            `;
            container.appendChild(item);
        });
    }

    /**
     * Load chat data
     */
    async loadChatData() {
        try {
            // Initialize empty chat list first
            this.displayChatList([]);
            
            // Load active rooms from database
            await this.loadActiveRoomsFromDB();
            
            // Initialize WebSocket for real-time chat when entering chat section
            if (!this.state.socket || this.state.socket.readyState !== WebSocket.OPEN) {
                console.log('🔌 Initializing WebSocket for chat section...');
                await this.initializeWebSocket();
            }
            
        } catch (error) {
            console.error('❌ Failed to load chat data:', error);
        }
    }
    
    /**
     * Load active rooms from database
     */
    async loadActiveRoomsFromDB() {
        try {
            console.log('📋 Loading active rooms from database...');
            
            const response = await this.apiCall('/api/support/rooms?active=true');
            console.log('📋 API Response:', response);
            
            if (response.success && response.rooms) {
                console.log('📋 Active rooms from DB:', response.rooms);
                
                // Convert to chat list format
                const chatList = response.rooms.map(room => ({
                    userId: room.user_id,
                    userName: room.user_name || 'Guest User',
                    email: room.user_email || null,
                    isGuest: room.is_guest || false,
                    roomId: room.room_id,
                    lastMessage: room.last_message || 'Đã kết nối chat',
                    timestamp: new Date(room.last_activity || room.created_at),
                    unreadCount: 0,
                    isOnline: true
                }));
                
                this.displayChatList(chatList);
                this.updateChatStats(chatList);
            } else {
                console.log('� No active rooms found in database');
                this.displayChatList([]);
            }
        } catch (error) {
            console.error('❌ Failed to load rooms from database:', error);
            this.displayChatList([]);
        }
    }
    
    /**
     * Display chat list in UI
     */
    displayChatList(chats) {
        const chatList = document.getElementById('chatList'); // Fixed: changed from 'active-chats-list' to 'chatList'
        if (!chatList) {
            console.warn('Chat list container not found - looking for #chatList');
            return;
        }
        
        // Clear existing list
        chatList.innerHTML = '';
        
        if (chats.length === 0) {
            chatList.innerHTML = `
                <div class="no-chats">
                    <i class="fas fa-comments"></i>
                    <p>Đang chờ khách hàng...</p>
                    <small>✅ WebSocket đã sẵn sàng. Khách hàng sẽ xuất hiện khi họ bắt đầu chat.</small>
                    <div style="margin-top: 10px; font-size: 12px; color: #666;">
                        WebSocket: ${this.state.socket?.readyState === WebSocket.OPEN ? '🟢 Kết nối' : '🔴 Chưa kết nối'}
                    </div>
                </div>
            `;
            return;
        }
        
        // Display each chat
        chats.forEach(chat => {
            const chatItem = this.createChatListItem(chat);
            chatList.appendChild(chatItem);
        });
    }
    
    /**
     * Display new chat message in real-time
     */
    displayNewChatMessage(messageData) {
        // Update chat list if message is from a new user
        this.updateChatList(messageData);
        
        // If chat window is open for this user, add message
        const activeChatUserId = document.querySelector('.chat-window')?.dataset.userId;
        if (activeChatUserId === messageData.sender_id) {
            this.addMessageToChatWindow(messageData);
        }
        
        // Show notification for new messages
        if (messageData.sender_type === 'user') {
            this.showChatNotification(messageData);
        }
    }
    
    /**
     * Update chat list with new message
     */
    updateChatList(messageData) {
        const chatList = document.getElementById('chatList'); // Fixed: changed from 'active-chats-list'
        if (!chatList) return;
        
        const userId = messageData.sender_id;
        let chatItem = chatList.querySelector(`[data-user-id="${userId}"]`);
        
        if (!chatItem) {
            // Create new chat item
            chatItem = this.createChatListItem({
                userId: userId,
                userName: messageData.sender_name,
                lastMessage: messageData.content,
                timestamp: new Date(messageData.timestamp),
                unreadCount: 1,
                isOnline: true
            });
            chatList.insertBefore(chatItem, chatList.firstChild);
        } else {
            // Update existing chat item
            const lastMessage = chatItem.querySelector('.chat-preview');
            const timestamp = chatItem.querySelector('.chat-time');
            const unreadBadge = chatItem.querySelector('.unread-badge');
            
            if (lastMessage) lastMessage.textContent = messageData.content;
            if (timestamp) timestamp.textContent = this.formatTime(new Date(messageData.timestamp));
            
            // Update unread count
            if (unreadBadge) {
                const currentCount = parseInt(unreadBadge.textContent) || 0;
                unreadBadge.textContent = currentCount + 1;
                unreadBadge.style.display = 'block';
            }
            
            // Move to top
            chatList.insertBefore(chatItem, chatList.firstChild);
        }
    }
    
    /**
     * Create chat list item
     */
    createChatListItem(chat) {
        const item = document.createElement('div');
        item.className = 'chat-item';
        item.dataset.userId = chat.userId;
        
        item.innerHTML = `
            <div class="chat-avatar" onclick="supportPortal.openChatWindow('${chat.userId}', '${chat.userName}')">
                <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(chat.userName)}&background=4f46e5&color=fff" 
                     alt="${chat.userName}">
                <span class="status-indicator ${chat.isOnline ? 'online' : 'offline'}"></span>
            </div>
            <div class="chat-content" onclick="supportPortal.openChatWindow('${chat.userId}', '${chat.userName}')">
                <div class="chat-header">
                    <h4 class="chat-name">${chat.userName}</h4>
                    <span class="chat-time">${this.formatTime(chat.timestamp)}</span>
                </div>
                <div class="chat-footer">
                    <p class="chat-preview">${chat.lastMessage}</p>
                    <span class="unread-badge" style="display: ${chat.unreadCount > 0 ? 'block' : 'none'}">${chat.unreadCount}</span>
                </div>
            </div>
            <div class="chat-actions-list">
                <button class="btn-icon btn-delete" onclick="event.stopPropagation(); supportPortal.deleteConversation('${chat.userId}', '${chat.userName}')" title="Xóa cuộc trò chuyện">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        
        return item;
    }
    
    /**
     * Open chat window for specific user - Enhanced for multiple windows
     */
    openChatWindow(userId, userName) {
        // Check if window already exists
        if (this.chatWindows.has(userId)) {
            this.focusExistingChatWindow(userId);
            return;
        }
        
        // Create new chat window for this user
        this.createChatWindow(userId, userName);
        
        // Connect to specific user's chat room
        this.connectToUserChatRoom(userId, userName);
    }
    
    /**
     * Connect to specific user chat room
     */
    connectToUserChatRoom(userId, userName) {
        // Close existing user-specific connection if any
        if (this.state.userSocket) {
            this.state.userSocket.close();
        }
        
        // Connect to specific user's room - use user_id parameter to join the customer's room
        const userRoomWs = `wss://hipet-chat.tocotoco.workers.dev/chat?user_id=${userId}`;
        console.log(`🔗 Connecting to user room: support-user-${userId}`);
        
        this.state.userSocket = new WebSocket(userRoomWs);
        
        this.state.userSocket.onopen = (event) => {
            console.log(`✅ Connected to user ${userName}'s chat room`);
            
            // Send join message for this specific room
            this.state.userSocket.send(JSON.stringify({
                type: 'join_room',
                room_id: `support-user-${userId}`,
                sender_id: `support-${this.state.currentUser?.id || 'agent'}`,
                sender_name: this.state.currentUser?.name || 'Support Agent',
                sender_type: 'support'
            }));
        };
        
        this.state.userSocket.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                this.handleUserChatMessage(data);
            } catch (error) {
                console.error('Error parsing user chat message:', error);
            }
        };
        
        this.state.userSocket.onclose = (event) => {
            console.log(`🔌 User chat room disconnected: ${event.code}`);
        };
        
        this.state.userSocket.onerror = (error) => {
            console.error('❌ User chat room error:', error);
        };
    }
    
    /**
     * Handle user-specific chat messages
     */
    handleUserChatMessage(data) {
        switch (data.type) {
            case 'message':
                // Add message to current chat window if it's open
                this.addMessageToChatWindow(data);
                break;
                
            case 'history':
                this.loadChatHistory(data);
                break;
                
            case 'user_joined':
                console.log('User joined room:', data);
                break;
                
            case 'user_left':
                console.log('User left room:', data);
                break;
                
            case 'typing':
                this.handleTypingIndicator(data);
                break;
                
            default:
                console.log('Unknown user chat message type:', data.type);
        }
    }
    
    /**
     * Handle room creation notification
     */
    handleRoomCreated(data) {
        console.log('🏠 New support room created:', data.room_id);
        console.log('👤 User info:', data.user_info);
        console.log('📋 Full create_room data:', data);
        
        // Add user to chat list automatically
        if (data.user_info) {
            this.addUserToChatList({
                userId: data.user_info.id,
                userName: data.user_info.name,
                email: data.user_info.email,
                isGuest: data.user_info.is_guest,
                roomId: data.room_id,
                timestamp: new Date(),
                isOnline: true,
                lastMessage: '💬 Đã kết nối chat support'
            });
        }
        
        // Show notification to support agent
        this.showNotification(`Khách hàng ${data.user_info?.name || 'Guest'} đã kết nối chat support`, 'info');
    }
    
    /**
     * Add user to chat list
     */
    addUserToChatList(userInfo) {
        const chatList = document.getElementById('chatList'); // Fixed: changed from 'active-chats-list'
        if (!chatList) return;
        
        // Check if user already exists
        const existingItem = chatList.querySelector(`[data-user-id="${userInfo.userId}"]`);
        if (existingItem) {
            console.log('User already in chat list:', userInfo.userId);
            return;
        }
        
        // Create new chat item
        const chatItem = this.createChatListItem(userInfo);
        chatList.insertBefore(chatItem, chatList.firstChild);
        
        // Update chat counter
        this.updateChatNotifications();
    }
    
    /**
     * Load chat history from database
     */
    async loadChatHistory(userId, userName) {
        try {
            const roomId = `support-user-${userId}`;
            console.log('📜 Loading chat history for room:', roomId);
            
            const response = await this.apiCall(`/api/support/messages?room_id=${roomId}&limit=50`);
            if (response.success && response.data) {
                console.log('📜 Chat history loaded:', response.data);
                
                // Create chat window with history
                this.createChatWindowWithHistory(userId, userName, response.data);
                
                // Connect to WebSocket for real-time updates
                this.connectToUserRoom(userId, userName);
            } else {
                console.log('📜 No chat history found, creating empty window');
                this.createChatWindowWithHistory(userId, userName, []);
                this.connectToUserRoom(userId, userName);
            }
        } catch (error) {
            console.error('❌ Failed to load chat history:', error);
            this.createChatWindowWithHistory(userId, userName, []);
            this.connectToUserRoom(userId, userName);
        }
    }
    
    /**
     * Create chat window with history
     */
    createChatWindowWithHistory(userId, userName, messages) {
        const existingContainer = document.querySelector('.chat-container');
        if (existingContainer) {
            existingContainer.remove();
        }
        
        const container = document.createElement('div');
        container.className = 'chat-container';
        container.innerHTML = `
            <div class="chat-window" data-user-id="${userId}">
                <div class="chat-header">
                    <div class="chat-user-info">
                        <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=4f46e5&color=fff" 
                             alt="${userName}" class="chat-user-avatar">
                        <div class="chat-user-details">
                            <h4>${userName}</h4>
                            <span class="user-status">Đang online</span>
                        </div>
                    </div>
                </div>
                
                <div class="chat-messages" id="chat-messages-${userId}">
                    ${messages.length === 0 ? 
                        '<div class="no-messages"><p>Chưa có tin nhắn nào</p></div>' : 
                        messages.map(msg => `
                            <div class="message ${msg.sender_type === 'user' ? 'user-message' : 'support-message'}">
                                <div class="message-content">
                                    <div class="message-text">${msg.content}</div>
                                    <div class="message-time">${this.formatTime(new Date(msg.timestamp))}</div>
                                </div>
                            </div>
                        `).join('')
                    }
                </div>
                
                <div class="chat-input">
                    <textarea placeholder="Nhập tin nhắn..." id="support-reply-${userId}"></textarea>
                    <button onclick="supportApp.sendChatMessage('${userId}')">
                        <i class="fas fa-paper-plane"></i>
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(container);
    }

    createChatWindow(userId, userName) {
        // Check if chat window already exists
        if (this.chatWindows.has(userId)) {
            this.focusExistingChatWindow(userId);
            return;
        }
        
        // Create new chat window
        const windowId = `chat-window-${userId}`;
        const container = document.createElement('div');
        container.id = windowId;
        container.className = 'chat-container';
        container.style.zIndex = 1000 + this.chatWindows.size;
        
        // Position window (offset for multiple windows)
        const offset = this.chatWindows.size * 20;
        container.style.left = `${400 + offset}px`;
        container.style.top = `${100 + offset}px`;
        
        container.innerHTML = `
            <div class="chat-window" data-user-id="${userId}">
                <div class="chat-header">
                    <div class="chat-user-info">
                        <img src="https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=4f46e5&color=fff" 
                             alt="${userName}" class="chat-user-avatar">
                        <div class="chat-user-details">
                            <h4>${userName}</h4>
                            <span class="user-status">Đang online</span>
                        </div>
                    </div>
                    <div class="chat-actions">
                        <button class="btn-icon" onclick="supportPortal.deleteConversation('${userId}', '${userName}')" title="Xóa cuộc trò chuyện">
                            <i class="fas fa-trash"></i>
                        </button>
                        <button class="btn-icon" onclick="supportPortal.minimizeChatWindow('${userId}')" title="Thu nhỏ">
                            <i class="fas fa-minus"></i>
                        </button>
                        <button class="btn-icon" onclick="supportPortal.closeChatWindow('${userId}')" title="Đóng">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                </div>
                
                <div class="chat-messages" id="chat-messages-${userId}">
                    <div class="chat-loading">
                        <i class="fas fa-spinner fa-spin"></i>
                        <span>Đang tải tin nhắn...</span>
                    </div>
                </div>
                
                <div class="chat-input-area">
                    <div class="chat-input-container">
                        <input type="text" 
                               id="chat-input-${userId}" 
                               placeholder="Nhập tin nhắn..." 
                               onkeypress="if(event.key==='Enter') supportPortal.sendChatMessage('${userId}')"
                               maxlength="500">
                        <button onclick="supportPortal.sendChatMessage('${userId}')" class="send-btn">
                            <i class="fas fa-paper-plane"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(container);
        
        // Store window data
        this.chatWindows.set(userId, {
            container: container,
            userName: userName,
            lastActivity: Date.now(),
            minimized: false
        });
        
        // Load cached messages or fetch from server
        this.loadChatMessages(userId);
        
        // Set auto-cleanup timer
        this.setCleanupTimer(userId);
        
        // Focus input
        setTimeout(() => {
            const input = document.getElementById(`chat-input-${userId}`);
            if (input) input.focus();
        }, 100);
        
        console.log(`✅ Created chat window for user ${userId} (${userName})`);
    }
    
    // Helper methods for multiple chat windows
    focusExistingChatWindow(userId) {
        const windowData = this.chatWindows.get(userId);
        if (windowData) {
            const container = windowData.container;
            container.style.zIndex = 1000 + this.chatWindows.size;
            container.scrollIntoView({ behavior: 'smooth', block: 'center' });
            
            // Update last activity
            windowData.lastActivity = Date.now();
            this.setCleanupTimer(userId);
            
            // Focus input
            const input = document.getElementById(`chat-input-${userId}`);
            if (input) input.focus();
            
            console.log(`👁️ Focused existing chat window for user ${userId}`);
        }
    }
    
    /**
     * Delete conversation
     */
    async deleteConversation(userId, userName) {
        if (!confirm(`Bạn có chắc chắn muốn xóa cuộc trò chuyện với ${userName}?\n\nHành động này không thể hoàn tác.`)) {
            return;
        }
        
        try {
            // Show loading
            this.showLoading(true);
            
            // Send delete request to backend
            const response = await this.apiCall(`/api/support/conversations/${userId}`, {
                method: 'DELETE'
            });
            
            if (response.success) {
                // Remove from chat list
                const chatListItem = document.querySelector(`[data-user-id="${userId}"]`);
                if (chatListItem) {
                    chatListItem.remove();
                }
                
                // Close chat window if open
                this.closeChatWindow(userId);
                
                // Clear from cache
                this.chatCache.delete(userId);
                
                // Remove from active chats
                this.activeChatWindows.delete(userId);
                
                // Show success message
                this.showSuccess(`Đã xóa cuộc trò chuyện với ${userName}`);
                
                // Refresh chat list
                await this.loadChatData();
                
            } else {
                this.showError('Không thể xóa cuộc trò chuyện. Vui lòng thử lại.');
            }
            
        } catch (error) {
            console.error('Error deleting conversation:', error);
            this.showError('Có lỗi xảy ra khi xóa cuộc trò chuyện');
        } finally {
            this.showLoading(false);
        }
    }

    closeChatWindow(userId) {
        const windowData = this.chatWindows.get(userId);
        if (windowData) {
            // Save messages to cache before closing
            const messagesDiv = document.getElementById(`chat-messages-${userId}`);
            if (messagesDiv) {
                this.chatCache.set(userId, messagesDiv.innerHTML);
            }
            
            // Remove DOM element
            windowData.container.remove();
            
            // Clear timer
            if (this.chatTimers.has(userId)) {
                clearTimeout(this.chatTimers.get(userId));
                this.chatTimers.delete(userId);
            }
            
            // Remove from active windows
            this.chatWindows.delete(userId);
            
            console.log(`❌ Closed chat window for user ${userId}`);
        }
    }
    
    minimizeChatWindow(userId) {
        const windowData = this.chatWindows.get(userId);
        if (windowData) {
            const container = windowData.container;
            const chatWindow = container.querySelector('.chat-window');
            
            if (windowData.minimized) {
                // Restore
                chatWindow.style.height = 'auto';
                windowData.minimized = false;
                console.log(`🔼 Restored chat window for user ${userId}`);
            } else {
                // Minimize
                chatWindow.style.height = '60px';
                windowData.minimized = true;
                console.log(`🔽 Minimized chat window for user ${userId}`);
            }
        }
    }
    
    setCleanupTimer(userId) {
        // Auto cleanup disabled - chat windows will persist until manually closed
        console.log(`🔒 Auto cleanup disabled for user ${userId} - chat window will persist`);
        
        // Clear any existing timer
        if (this.chatTimers.has(userId)) {
            clearTimeout(this.chatTimers.get(userId));
            this.chatTimers.delete(userId);
        }
        
        // Note: Chat windows will remain open until user manually closes them
        // This preserves conversation continuity and history
    }
    
    loadChatMessages(userId) {
        // Check cache first
        if (this.chatCache.has(userId)) {
            const messagesDiv = document.getElementById(`chat-messages-${userId}`);
            if (messagesDiv) {
                messagesDiv.innerHTML = this.chatCache.get(userId);
                console.log(`📋 Loaded cached messages for user ${userId}`);
                return;
            }
        }
        
        // Load from server
        this.loadUserChatHistory(userId);
    }
    
    updateChatActivity(userId) {
        const windowData = this.chatWindows.get(userId);
        if (windowData) {
            windowData.lastActivity = Date.now();
            this.setCleanupTimer(userId);
        }
    }
    
    /**
     * Send chat message to user
     */
    sendChatMessage(userId) {
        const input = document.getElementById(`chat-input-${userId}`);
        const message = input?.value.trim();
        
        if (!message) return;
        
        // Update chat activity
        this.updateChatActivity(userId);
        
        const messageData = {
            type: 'message',
            content: message,
            sender_id: `support-${this.state.currentUser?.id || 'agent'}`,
            sender_name: this.state.currentUser?.name || 'Support Agent',
            sender_type: 'support',
            room_id: `support-user-${userId}`
        };
        
        // Send via user-specific WebSocket if connected
        if (this.state.userSocket && this.state.userSocket.readyState === WebSocket.OPEN) {
            try {
                this.state.userSocket.send(JSON.stringify(messageData));
                console.log('📤 Message sent via user-specific WebSocket');
                
                // Don't add to chat window immediately - let WebSocket echo handle it to avoid duplicates
                
                // Clear input
                input.value = '';
            } catch (error) {
                console.error('Error sending message via user socket:', error);
                this.showError('Không thể gửi tin nhắn. Vui lòng thử lại.');
            }
        } else {
            console.log('🔌 User-specific WebSocket not connected');
            this.showError('Chưa kết nối đến phòng chat của khách hàng.');
        }
    }
    
    /**
     * Add message to chat window
     */
    addMessageToChatWindow(messageData) {
        const userId = messageData.room_id?.replace('support-user-', '') || messageData.sender_id;
        const messagesContainer = document.getElementById(`chat-messages-${userId}`);
        
        if (!messagesContainer) return;
        
        // Remove loading indicator
        const loading = messagesContainer.querySelector('.chat-loading');
        if (loading) loading.remove();
        
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${messageData.sender_type === 'support' ? 'outgoing' : 'incoming'}`;
        
        const time = new Date(messageData.timestamp);
        messageDiv.innerHTML = `
            <div class="message-content">
                <p>${messageData.content}</p>
                <span class="message-time">${this.formatTime(time)}</span>
            </div>
        `;
        
        messagesContainer.appendChild(messageDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    /**
     * Load tickets data
     */
    async loadTicketsData() {
        try {
            const response = await this.apiCall('/api/support/tickets');
            if (response.success) {
                this.displayTicketsList(response.data);
            }
        } catch (error) {
            console.error('❌ Failed to load tickets data:', error);
        }
    }

    /**
     * Display tickets list
     */
    displayTicketsList(tickets) {
        const tbody = document.getElementById('tickets-table-body');
        if (!tbody) return;

        tbody.innerHTML = '';

        tickets.forEach(ticket => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="ticket-id">#${ticket.id}</td>
                <td class="ticket-subject">${ticket.subject}</td>
                <td>${ticket.customerName}</td>
                <td><span class="status-badge status-${ticket.status}">${ticket.statusText}</span></td>
                <td class="priority-${ticket.priority}">${ticket.priorityText}</td>
                <td>${ticket.assignedTo || 'Chưa giao'}</td>
                <td>${this.formatDate(ticket.createdAt)}</td>
                <td>
                    <button class="btn btn-sm btn-primary" onclick="viewTicket(${ticket.id})">
                        <i class="fas fa-eye"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });
    }

    /**
     * Handle search functionality
     */
    handleSearch(event) {
        const query = event.target.value.trim();
        if (query.length > 2) {
            this.performSearch(query);
        }
    }

    /**
     * Perform search across all data
     */
    async performSearch(query) {
        try {
            const response = await this.apiCall(`/api/support/search?q=${encodeURIComponent(query)}`);
            if (response.success) {
                this.displaySearchResults(response.data);
            }
        } catch (error) {
            console.error('❌ Search failed:', error);
        }
    }

    /**
     * Handle filter changes
     */
    handleFilterChange(event) {
        const filter = event.target;
        const section = this.state.activeSection;
        
        // Apply filter based on current section
        this.applyFilter(section, filter.id, filter.value);
    }

    /**
     * Apply filter to current section
     */
    async applyFilter(section, filterId, filterValue) {
        try {
            // Reload section data with filter
            await this.loadSectionData(section);
        } catch (error) {
            console.error('❌ Filter application failed:', error);
        }
    }

    /**
     * Update dashboard data periodically
     */
    async updateDashboardData() {
        if (this.state.activeSection === 'dashboard') {
            await this.loadDashboardData();
        }
    }

    /**
     * Make API call to backend worker
     */
    async apiCall(endpoint, options = {}) {
        const token = localStorage.getItem('support_token');
        
        const defaultOptions = {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': token ? `Bearer ${token}` : undefined
            }
        };

        if (options.body) {
            defaultOptions.body = JSON.stringify(options.body);
        }

        const finalOptions = { ...defaultOptions, ...options };

        try {
            console.log('🔗 API Call:', this.config.apiBase + endpoint, finalOptions);
            const response = await fetch(this.config.apiBase + endpoint, finalOptions);
            
            console.log('📡 API Response Status:', response.status, response.statusText);
            
            if (!response.ok) {
                const errorText = await response.text();
                console.error('❌ API Error Response:', errorText);
                throw new Error(`HTTP ${response.status}: ${response.statusText} - ${errorText}`);
            }

            const jsonData = await response.json();
            console.log('📊 API Response Data:', jsonData);
            return jsonData;

        } catch (error) {
            console.error('❌ API call failed:', error);
            throw error;
        }
    }

    /**
     * Show/Hide UI elements
     */
    showLoading(show) {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.style.display = show ? 'flex' : 'none';
        }
    }

    showLoginScreen() {
        const loginScreen = document.getElementById('loginScreen');
        const dashboard = document.getElementById('dashboard');
        
        if (loginScreen) loginScreen.classList.remove('hidden');
        if (dashboard) dashboard.classList.add('hidden');
        
        // Focus on username field
        const usernameField = document.getElementById('username');
        if (usernameField) usernameField.focus();
    }

    showDashboard() {
        const loginScreen = document.getElementById('loginScreen');
        const dashboard = document.getElementById('dashboard');
        
        if (loginScreen) loginScreen.classList.add('hidden');
        if (dashboard) dashboard.classList.remove('hidden');
        
        this.switchSection('dashboard');
        this.loadDashboardData();
    }

    hideLoadingOverlay() {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.style.opacity = '0';
            setTimeout(() => {
                overlay.style.display = 'none';
            }, 300);
        }
    }

    /**
     * Utility functions
     */
    formatDate(timestamp) {
        return new Date(timestamp).toLocaleDateString('vi-VN');
    }

    formatTime(timestamp) {
        return new Date(timestamp).toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    /**
     * Show toast notifications
     */
    showSuccess(message) {
        this.showToast(message, 'success');
    }

    showError(message) {
        this.showToast(message, 'error');
    }

    showInfo(message) {
        this.showToast(message, 'info');
    }

    showToast(message, type = 'info') {
        let container = document.getElementById('toast-container');
        if (!container) {
            // Create toast container if it doesn't exist
            container = document.createElement('div');
            container.id = 'toast-container';
            container.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                z-index: 1100;
            `;
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <div class="toast-icon">
                <i class="fas ${this.getToastIcon(type)}"></i>
            </div>
            <div class="toast-content">
                <div class="toast-message">${message}</div>
            </div>
            <button class="toast-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;

        // Apply toast styles
        this.applyToastStyles(toast, type);
        
        container.appendChild(toast);

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (toast.parentElement) {
                toast.remove();
            }
        }, 5000);
    }

    applyToastStyles(toast, type) {
        const colors = {
            success: '#10b981',
            error: '#ef4444',
            warning: '#f59e0b',
            info: '#3b82f6'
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

        const icon = toast.querySelector('.toast-icon');
        if (icon) {
            icon.style.color = colors[type];
            icon.style.marginRight = '12px';
        }

        const closeBtn = toast.querySelector('.toast-close');
        if (closeBtn) {
            closeBtn.style.cssText = `
                background: none;
                border: none;
                color: #64748b;
                cursor: pointer;
                padding: 4px;
                border-radius: 4px;
            `;
        }
    }

    getToastIcon(type) {
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };
        return icons[type] || icons.info;
    }

    /**
     * Handle network events
     */
    handleOnline() {
        this.showSuccess('Kết nối mạng đã được khôi phục');
        this.startDataPolling();
    }

    handleOffline() {
        this.showError('Mất kết nối mạng');
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
        }
    }

    /**
     * Start message polling as fallback
     */
    startMessagePolling() {
        // Clear existing polling interval
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
        }
        
        // Poll for new messages every 10 seconds
        this.pollInterval = setInterval(() => {
            if (this.state.activeSection === 'chat') {
                console.log('🔄 Polling for chat updates...');
                this.loadActiveRoomsFromDB();
            }
        }, 10000);
        
        console.log('✅ Message polling started');
    }

    /**
     * Cleanup resources
     */
    cleanup() {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
        }
        if (this.state.socket) {
            this.state.socket.close();
        }
        if (this.state.userSocket) {
            this.state.userSocket.close();
        }
        if (this.ticketsChart) {
            this.ticketsChart.destroy();
        }
    }

    /**
     * Format time for display
     */
    formatTime(date) {
        return date.toLocaleTimeString('vi-VN', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    }
    
    /**
     * Mark chat as read
     */
    markChatAsRead(userId) {
        const chatItem = document.querySelector(`[data-user-id="${userId}"]`);
        if (chatItem) {
            const unreadBadge = chatItem.querySelector('.unread-badge');
            if (unreadBadge) {
                unreadBadge.style.display = 'none';
                unreadBadge.textContent = '0';
            }
        }
    }
    
    /**
     * Load user chat history
     */
    async loadUserChatHistory(userId) {
        // For now, just remove loading indicator
        // In real implementation, you would load from backend
        setTimeout(() => {
            const messagesContainer = document.getElementById(`chat-messages-${userId}`);
            if (messagesContainer) {
                const loading = messagesContainer.querySelector('.chat-loading');
                if (loading) {
                    loading.innerHTML = `
                        <div class="chat-welcome">
                            <i class="fas fa-comments"></i>
                            <p>Cuộc trò chuyện với khách hàng đã bắt đầu</p>
                        </div>
                    `;
                }
            }
        }, 1000);
    }
    
    /**
     * Show chat notification
     */
    showChatNotification(messageData) {
        // Update notification badge
        const chatBadge = document.getElementById('chat-badge');
        if (chatBadge) {
            const currentCount = parseInt(chatBadge.textContent) || 0;
            chatBadge.textContent = currentCount + 1;
            chatBadge.style.display = 'block';
        }
        
        // Show browser notification if permission granted
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(`Tin nhắn mới từ ${messageData.sender_name}`, {
                body: messageData.content,
                icon: '/favicon.ico'
            });
        }
    }
    
    /**
     * Handle user joined event
     */
    handleUserJoined(data) {
        console.log('User joined:', data);
        this.updateChatNotifications();
    }
    
    /**
     * Handle user left event
     */
    handleUserLeft(data) {
        console.log('User left:', data);
        this.updateChatNotifications();
    }
    
    /**
     * Handle typing indicator
     */
    handleTypingIndicator(data) {
        // Show typing indicator in chat window
        const userId = data.sender_id;
        const messagesContainer = document.getElementById(`chat-messages-${userId}`);
        
        if (messagesContainer) {
            let typingIndicator = messagesContainer.querySelector('.typing-indicator');
            
            if (data.is_typing) {
                if (!typingIndicator) {
                    typingIndicator = document.createElement('div');
                    typingIndicator.className = 'typing-indicator';
                    typingIndicator.innerHTML = `
                        <div class="typing-dots">
                            <span></span>
                            <span></span>
                            <span></span>
                        </div>
                        <span class="typing-text">${data.sender_name} đang nhập...</span>
                    `;
                    messagesContainer.appendChild(typingIndicator);
                    messagesContainer.scrollTop = messagesContainer.scrollHeight;
                }
            } else {
                if (typingIndicator) {
                    typingIndicator.remove();
                }
            }
        }
    }
    
    /**
     * Load chat history from WebSocket
     */
    loadChatHistory(data) {
        if (data.messages && data.messages.length > 0) {
            data.messages.forEach(msg => {
                this.addMessageToChatWindow(msg);
            });
        }
    }
    
    /**
     * Update chat notifications count
     */
    updateChatNotifications() {
        // This would typically be called to refresh notification counts
        setTimeout(async () => {
            try {
                await this.updateDashboardData();
            } catch (error) {
                console.error('Error updating notifications:', error);
            }
        }, 100);
    }
    
    /**
     * Minimize chat window
     */
    minimizeChatWindow() {
        const container = document.querySelector('.chat-container');
        if (container) {
            container.style.display = 'none';
        }
    }
    
    /**
     * Close chat window
     */
    closeChatWindow() {
        const container = document.querySelector('.chat-container');
        if (container) {
            container.remove();
        }
        
        // Close user-specific WebSocket connection
        if (this.state.userSocket) {
            this.state.userSocket.close();
            this.state.userSocket = null;
        }
    }

    /**
     * Logout user
     */
    logout() {
        this.cleanup();
        localStorage.removeItem('support_token');
        localStorage.removeItem('support_user');
        this.state.isAuthenticated = false;
        this.state.currentUser = null;
        this.showLoginScreen();
        this.showInfo('Đã đăng xuất thành công');
    }
}

/**
 * Global utility functions
 */
function togglePassword(inputId) {
    const input = document.getElementById(inputId);
    const button = input.nextElementSibling;
    const icon = button.querySelector('i');
    
    if (input.type === 'password') {
        input.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        input.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
}

function logout() {
    if (window.supportPortal) {
        window.supportPortal.logout();
    }
}

function viewTicket(ticketId) {
    console.log('View ticket:', ticketId);
    // TODO: Implement ticket view modal
}

// Initialize Support Portal when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.supportPortal = new SupportPortal();
    window.supportApp = window.supportPortal; // Alias for easier access
});

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SupportPortal;
}