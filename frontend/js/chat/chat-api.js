/**
 * Chat API Module
 * Handles chat-related API calls with UUID support
 */

import { API_BASE } from '../core/config.js';

/**
 * Get or create conversation with another user
 * @param {string} participantUuid - Participant user UUID
 * @returns {Promise<string>} Conversation ID
 */
export async function getOrCreateConversation(participantUuid) {
    try {
        // First try to find existing conversation
        const findResponse = await fetch(
            `${API_BASE}/api/chat/conversations/find?participant_uuid=${participantUuid}`,
            {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('authToken')}`
                }
            }
        );
        
        if (findResponse.ok) {
            const findData = await findResponse.json();
            if (findData.conversation_id) {
                return findData.conversation_id;
            }
        }
        
        // Create new conversation if not found
        const createResponse = await fetch(`${API_BASE}/api/chat/conversations`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            },
            body: JSON.stringify({
                participant_uuid: participantUuid,
                subject: 'Trò chuyện về thú cưng'
            })
        });
        
        if (createResponse.ok) {
            const createData = await createResponse.json();
            return createData.conversation_id;
        }
    } catch (error) {
        console.error('Get or create conversation error:', error);
    }
    return null;
}

/**
 * Fetch conversation messages
 * @param {string} conversationId - Conversation ID
 * @returns {Promise<Array>} Array of messages
 */
export async function fetchConversationMessages(conversationId) {
    try {
        const response = await fetch(`${API_BASE}/api/chat/conversations/${conversationId}`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            return data.messages || [];
        } else {
            throw new Error('Failed to fetch messages');
        }
    } catch (error) {
        console.error('Fetch messages error:', error);
        return [];
    }
}

/**
 * Send message in conversation
 * @param {string} conversationId - Conversation ID
 * @param {string} content - Message content
 * @param {string} messageType - Message type (text, image, etc.)
 * @returns {Promise<Object>} Sent message
 */
export async function sendMessage(conversationId, content, messageType = 'text') {
    try {
        const response = await fetch(`${API_BASE}/api/chat/conversations/${conversationId}/messages`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            },
            body: JSON.stringify({
                content: content,
                message_type: messageType
            })
        });
        
        if (response.ok) {
            return await response.json();
        } else {
            throw new Error('Failed to send message');
        }
    } catch (error) {
        console.error('Send message error:', error);
        throw error;
    }
}

/**
 * Fetch all conversations for current user
 * @returns {Promise<Array>} Array of conversations
 */
export async function fetchConversations() {
    try {
        const response = await fetch(`${API_BASE}/api/chat/conversations`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            return data.conversations || [];
        } else {
            throw new Error('Failed to fetch conversations');
        }
    } catch (error) {
        console.error('Fetch conversations error:', error);
        return [];
    }
}

/**
 * Mark messages as read
 * @param {string} conversationId - Conversation ID
 * @returns {Promise<boolean>} Success status
 */
export async function markMessagesAsRead(conversationId) {
    try {
        const response = await fetch(
            `${API_BASE}/api/chat/conversations/${conversationId}/read`,
            {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('authToken')}`
                }
            }
        );
        
        return response.ok;
    } catch (error) {
        console.error('Mark as read error:', error);
        return false;
    }
}

/**
 * Delete conversation
 * @param {string} conversationId - Conversation ID
 * @returns {Promise<boolean>} Success status
 */
export async function deleteConversation(conversationId) {
    try {
        const response = await fetch(`${API_BASE}/api/chat/conversations/${conversationId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            }
        });
        
        return response.ok;
    } catch (error) {
        console.error('Delete conversation error:', error);
        return false;
    }
}

/**
 * Search messages
 * @param {string} query - Search query
 * @returns {Promise<Array>} Array of matching messages
 */
export async function searchMessages(query) {
    try {
        const response = await fetch(
            `${API_BASE}/api/chat/search?q=${encodeURIComponent(query)}`,
            {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('authToken')}`
                }
            }
        );
        
        if (response.ok) {
            const data = await response.json();
            return data.messages || [];
        } else {
            throw new Error('Search failed');
        }
    } catch (error) {
        console.error('Search messages error:', error);
        return [];
    }
}
