/**
 * Chat UI Module
 * Handles chat interface rendering and interactions
 */

import { getCurrentUser } from '../core/state.js';
import { fetchConversationMessages, sendMessage, markMessagesAsRead } from './chat-api.js';
import { formatDate } from '../ui/formatters.js';

// Current chat state
let currentConversationId = null;
let currentChatUser = null;

/**
 * Load and display chat messages
 * @param {string} userUuid - User UUID to chat with
 * @param {string} userName - User name
 */
export async function loadChatMessages(userUuid, userName) {
    const currentUser = getCurrentUser();
    if (!currentUser) return;
    
    try {
        // Get or create conversation
        const { getOrCreateConversation } = await import('./chat-api.js');
        const conversationId = await getOrCreateConversation(userUuid);
        
        if (!conversationId) {
            console.error('Failed to get conversation');
            return;
        }
        
        currentConversationId = conversationId;
        currentChatUser = { uuid: userUuid, name: userName };
        
        // Fetch messages
        const messages = await fetchConversationMessages(conversationId);
        
        // Display messages
        displayChatMessages(messages);
        
        // Mark as read
        await markMessagesAsRead(conversationId);
    } catch (error) {
        console.error('Load chat messages error:', error);
    }
}

/**
 * Display chat messages
 * @param {Array} messages - Array of message objects
 */
export function displayChatMessages(messages) {
    const messagesContainer = document.getElementById('chat-messages');
    if (!messagesContainer) return;
    
    const currentUser = getCurrentUser();
    messagesContainer.innerHTML = '';
    
    messages.forEach(message => {
        const div = document.createElement('div');
        const isSent = message.sender_uuid === currentUser?.user_uuid;
        div.className = `message ${isSent ? 'sent' : 'received'}`;
        
        div.innerHTML = `
            <div class="message-content">${escapeHtml(message.content)}</div>
            <div class="message-time">${formatTimeAgo(message.created_at)}</div>
        `;
        
        messagesContainer.appendChild(div);
    });
    
    // Scroll to bottom
    scrollToBottom(messagesContainer);
}

/**
 * Send chat message
 */
export async function sendChatMessage() {
    const input = document.getElementById('chat-input');
    if (!input || !input.value.trim() || !currentConversationId) return;
    
    const message = input.value.trim();
    input.value = '';
    
    try {
        await sendMessage(currentConversationId, message);
        
        // Reload messages
        const messages = await fetchConversationMessages(currentConversationId);
        displayChatMessages(messages);
    } catch (error) {
        console.error('Send message error:', error);
        if (window.showNotification) {
            window.showNotification('Không thể gửi tin nhắn', 'error');
        }
    }
}

/**
 * Open chat with user
 * @param {string} userUuid - User UUID
 * @param {string} userName - User name
 */
export function openChatWithUser(userUuid, userName) {
    // Show chat modal
    if (window.showModal) {
        window.showModal('chat-modal');
    }
    
    // Update chat header
    const chatHeader = document.getElementById('chat-header-name');
    if (chatHeader) {
        chatHeader.textContent = userName;
    }
    
    // Load messages
    loadChatMessages(userUuid, userName);
}

/**
 * Toggle chat widget
 */
export function toggleChat() {
    const chatWidget = document.getElementById('chat-widget');
    if (!chatWidget) return;
    
    const isVisible = chatWidget.style.display !== 'none';
    chatWidget.style.display = isVisible ? 'none' : 'flex';
    
    if (!isVisible) {
        // Chat is now visible, load conversations
        loadConversationsList();
    }
}

/**
 * Load conversations list
 */
async function loadConversationsList() {
    try {
        const { fetchConversations } = await import('./chat-api.js');
        const conversations = await fetchConversations();
        
        displayConversationsList(conversations);
    } catch (error) {
        console.error('Load conversations error:', error);
    }
}

/**
 * Display conversations list
 * @param {Array} conversations - Array of conversations
 */
function displayConversationsList(conversations) {
    const container = document.getElementById('conversations-list');
    if (!container) return;
    
    if (conversations.length === 0) {
        container.innerHTML = '<div class="empty-state">Chưa có cuộc trò chuyện nào</div>';
        return;
    }
    
    container.innerHTML = conversations.map(conv => `
        <div class="conversation-item" onclick="openConversation('${conv.id}', '${conv.participant_name}')">
            <div class="conversation-avatar">
                <img src="${conv.participant_avatar || '/frontend/images/default-avatar.svg'}" alt="${conv.participant_name}">
                ${conv.unread_count > 0 ? `<span class="unread-badge">${conv.unread_count}</span>` : ''}
            </div>
            <div class="conversation-details">
                <div class="conversation-name">${conv.participant_name}</div>
                <div class="conversation-last-message">${conv.last_message || 'Bắt đầu trò chuyện'}</div>
            </div>
            <div class="conversation-time">${formatTimeAgo(conv.updated_at)}</div>
        </div>
    `).join('');
}

/**
 * Format time ago
 * @param {string} dateString - Date string
 * @returns {string} Formatted time
 */
function formatTimeAgo(dateString) {
    if (!dateString) return '';
    
    const date = new Date(dateString);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000); // seconds
    
    if (diff < 60) return 'Vừa xong';
    if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
    if (diff < 604800) return `${Math.floor(diff / 86400)} ngày trước`;
    
    return formatDate(dateString);
}

/**
 * Escape HTML to prevent XSS
 * @param {string} text - Text to escape
 * @returns {string} Escaped text
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Scroll to bottom of container
 * @param {HTMLElement} container - Container element
 */
function scrollToBottom(container) {
    if (container) {
        container.scrollTop = container.scrollHeight;
    }
}

/**
 * Setup chat listeners
 */
export function setupChatListeners() {
    // Send message on Enter
    const chatInput = document.getElementById('chat-input');
    if (chatInput) {
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendChatMessage();
            }
        });
    }
    
    // Send button
    const sendBtn = document.getElementById('chat-send-btn');
    if (sendBtn) {
        sendBtn.addEventListener('click', sendChatMessage);
    }
    
    // Toggle chat button
    const toggleBtn = document.getElementById('toggle-chat-btn');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', toggleChat);
    }
}

/**
 * Get current conversation ID
 * @returns {string|null} Current conversation ID
 */
export function getCurrentConversationId() {
    return currentConversationId;
}

/**
 * Get current chat user
 * @returns {Object|null} Current chat user
 */
export function getCurrentChatUser() {
    return currentChatUser;
}
