// HiPet Chat System - WebSocket Support Chat
// Supports user-support chat with 5-minute auto-cleanup

export class RoomSql {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.clients = new Set();
    this.lastActivity = Date.now();
    this.chatHistory = [];
    this.maxHistorySize = 50;
    this.autoCleanupTimeout = 5 * 60 * 1000; // 5 minutes
    this.cleanupTimer = null;
    this.roomId = null; // Will be set when first client connects
    
    this.setupAutoCleanup();
  }

  async fetch(request) {
    const up = request.headers.get("Upgrade");
    if (!up || up.toLowerCase() !== "websocket") {
      return new Response("Expected a WebSocket upgrade", { status: 426 });
    }
    
    // Extract room ID from URL
    const url = new URL(request.url);
    const userId = url.searchParams.get("user_id");
    const ticketId = url.searchParams.get("ticket_id");
    const room = url.searchParams.get("room");
    
    if (userId) {
      this.roomId = `support-user-${userId}`;
    } else if (ticketId) {
      this.roomId = `support-ticket-${ticketId}`;
    } else if (room) {
      this.roomId = room;
    } else {
      this.roomId = `room-${Date.now()}`;
    }
    
    console.log(`🎯 Chat room ID: ${this.roomId}`);
    
    const pair = new WebSocketPair();
    const client = pair[0], server = pair[1];

    this.#session(server).catch(() => {
      try { server.close(1011, "internal error"); } catch {}
    });
    
    return new Response(null, { status: 101, webSocket: client });
  }

  setupAutoCleanup() {
    // Clear existing timer
    if (this.cleanupTimer) {
      clearTimeout(this.cleanupTimer);
    }
    
    // Set new cleanup timer
    this.cleanupTimer = setTimeout(() => {
      console.log(`🗑️ Auto-cleaning chat room after ${this.autoCleanupTimeout / 1000}s of inactivity`);
      this.cleanup();
    }, this.autoCleanupTimeout);
  }

  cleanup() {
    console.log('🗑️ Cleaning up chat room...');
    
    // Close all connections
    for (const ws of this.clients) {
      try {
        ws.send(JSON.stringify({
          type: "system",
          message: "Phiên chat đã kết thúc do không hoạt động trong 5 phút",
          timestamp: Date.now()
        }));
        ws.close(1000, "Session timeout");
      } catch (error) {
        console.error('Error closing client connection:', error);
      }
    }
    
    // Clear data
    this.clients.clear();
    this.chatHistory = [];
    
    if (this.cleanupTimer) {
      clearTimeout(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  updateActivity() {
    this.lastActivity = Date.now();
    this.setupAutoCleanup(); // Reset the cleanup timer
  }

  #broadcast(message, excludeClient = null) {
    const messageStr = JSON.stringify(message);
    
    for (const ws of this.clients) {
      if (ws !== excludeClient) {
        try { 
          ws.send(messageStr); 
        } catch (error) {
          console.error('Error broadcasting message:', error);
          this.clients.delete(ws);
        }
      }
    }
    
    // Add to history
    this.chatHistory.push({
      ...message,
      timestamp: Date.now()
    });
    
    // Limit history size
    if (this.chatHistory.length > this.maxHistorySize) {
      this.chatHistory = this.chatHistory.slice(-this.maxHistorySize);
    }
  }

  async #session(ws) {
    ws.accept();
    this.clients.add(ws);
    this.updateActivity();
    
    console.log(`👤 Client joined. Total clients: ${this.clients.size}`);
    
    // Update database room connection count
    try {
      if (this.env.DB) {
        await this.env.DB.prepare(`
          INSERT OR REPLACE INTO websocket_rooms (
            room_id, last_activity_at, auto_cleanup_at, connection_count, status
          ) VALUES (?, ?, ?, ?, 'active')
        `).bind(
          this.roomId || 'unknown',
          new Date().toISOString(),
          new Date(Date.now() + this.autoCleanupTimeout).toISOString(),
          this.clients.size
        ).run();
      }
    } catch (error) {
      console.error('Error updating room in database:', error);
    }
    
    // Load and send chat history to new client
    try {
      const historyMessages = await this.getRoomHistory(this.roomId || 'unknown');
      
      if (historyMessages.length > 0) {
        ws.send(JSON.stringify({
          type: "history",
          messages: historyMessages.map(msg => ({
            type: "message",
            content: msg.content,
            sender_name: msg.sender_name,
            sender_type: msg.sender_type,
            timestamp: new Date(msg.created_at).getTime()
          })),
          timestamp: Date.now()
        }));
        console.log(`📚 Sent ${historyMessages.length} history messages to new client`);
      }
    } catch (error) {
      console.error('Error loading chat history:', error);
      // Send in-memory history as fallback
      if (this.chatHistory.length > 0) {
        try {
          ws.send(JSON.stringify({
            type: "history",
            messages: this.chatHistory,
            timestamp: Date.now()
          }));
        } catch (fallbackError) {
          console.error('Error sending fallback history:', fallbackError);
        }
      }
    }
    
    // Notify others about new participant
    this.#broadcast({
      type: "user_joined",
      message: "Một người dùng đã tham gia cuộc trò chuyện",
      participants: this.clients.size
    }, ws);

    ws.addEventListener("message", async (e) => {
      this.updateActivity();
      
      let data;
      try { 
        data = JSON.parse(e.data); 
      } catch { 
        data = { type: "message", content: String(e.data) }; 
      }

      await this.handleMessage(data, ws);
    });

    const cleanup = async () => {
      this.clients.delete(ws);
      console.log(`👤 Client left. Remaining clients: ${this.clients.size}`);
      
      // Update database room connection count
      try {
        if (this.env.DB) {
          await this.env.DB.prepare(`
            UPDATE websocket_rooms 
            SET connection_count = ?, last_activity_at = ?
            WHERE room_id = ?
          `).bind(
            this.clients.size,
            new Date().toISOString(),
            this.roomId || 'unknown'
          ).run();
        }
      } catch (error) {
        console.error('Error updating room connection count:', error);
      }
      
      this.#broadcast({
        type: "user_left",
        message: "Một người dùng đã rời khỏi cuộc trò chuyện",
        participants: this.clients.size
      }, ws);
      
      // If no clients left, start cleanup countdown and run database cleanup
      if (this.clients.size === 0) {
        console.log('📭 No clients remaining, starting cleanup timer...');
        this.setupAutoCleanup();
        
        // Run database cleanup
        try {
          await this.cleanupInactiveRooms();
        } catch (error) {
          console.error('Error during room cleanup:', error);
        }
      }
    };
    
    ws.addEventListener("close", cleanup);
    ws.addEventListener("error", cleanup);
  }

  async handleMessage(data, senderWs) {
    const timestamp = Date.now();
    
    switch (data.type) {
      case "ping":
        try {
          senderWs.send(JSON.stringify({ 
            type: "pong", 
            timestamp: timestamp 
          }));
        } catch (error) {
          console.error('Error sending pong:', error);
        }
        break;
        
      case "message":
        const messageData = {
          type: "message",
          content: String(data.content || data.text || ""),
          sender_id: data.sender_id || "anonymous",
          sender_name: data.sender_name || "Người dùng",
          sender_type: data.sender_type || "user", // "user" or "support"
          room_id: data.room_id || "general",
          timestamp: timestamp
        };
        
        // Validate message
        if (!messageData.content.trim()) {
          try {
            senderWs.send(JSON.stringify({
              type: "error",
              message: "Tin nhắn không được để trống",
              timestamp: timestamp
            }));
          } catch (error) {
            console.error('Error sending error message:', error);
          }
          return;
        }
        
        console.log(`💬 Message from ${messageData.sender_name} (${messageData.sender_type}): ${messageData.content}`);
        
        // Broadcast message to all clients
        this.#broadcast(messageData);
        
        // TODO: Save to database if needed
        await this.saveMessageToDatabase(messageData);
        break;
        
      case "typing":
        // Broadcast typing indicator
        this.#broadcast({
          type: "typing",
          sender_id: data.sender_id || "anonymous",
          sender_name: data.sender_name || "Người dùng",
          is_typing: data.is_typing || false,
          timestamp: timestamp
        }, senderWs);
        break;
        
      case "join_room":
        // Handle room joining
        try {
          senderWs.send(JSON.stringify({
            type: "room_joined",
            room_id: data.room_id || "general",
            message: "Đã tham gia phòng chat",
            timestamp: timestamp
          }));
        } catch (error) {
          console.error('Error sending room joined confirmation:', error);
        }
        break;
        
      default:
        console.log(`❓ Unknown message type: ${data.type}`);
    }
  }

  async saveMessageToDatabase(messageData) {
    try {
      if (!this.env.DB) {
        console.log('💾 Database not available, message not saved');
        return;
      }

      // Save to websocket_messages table for temporary storage
      await this.env.DB.prepare(`
        INSERT INTO websocket_messages (
          room_id, sender_id, sender_name, sender_type, 
          content, message_type, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `).bind(
        messageData.room_id || 'unknown',
        messageData.sender_id || 'anonymous',
        messageData.sender_name || 'Unknown User',
        messageData.sender_type || 'user',
        messageData.content || '',
        'message',
        new Date(messageData.timestamp).toISOString()
      ).run();

      // Also save to permanent chat system if it's a support chat
      if (messageData.room_id && messageData.room_id.startsWith('support-')) {
        try {
          // Create a conversation record for support portal compatibility if it doesn't exist
          const userId = parseInt(messageData.sender_id) || null;
          if (userId && messageData.sender_type === 'user') {
            try {
              // Check if conversation already exists for this user
              const existingConv = await this.env.DB.prepare(`
                SELECT id FROM conversations 
                WHERE user1_id = ? AND type = 'support' AND status = 'active'
                ORDER BY created_at DESC LIMIT 1
              `).bind(userId).first();

              if (!existingConv) {
                // Create new conversation record
                await this.env.DB.prepare(`
                  INSERT INTO conversations (
                    uuid, user1_id, user2_id, type, status, category, last_message_at, created_at, updated_at
                  ) VALUES (?, ?, NULL, 'support', 'active', 'support_chat', ?, ?, ?)
                `).bind(
                  `conv-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                  userId,
                  new Date(messageData.timestamp).toISOString(),
                  new Date(messageData.timestamp).toISOString(),
                  new Date(messageData.timestamp).toISOString()
                ).run();
                console.log(`📝 Created conversation record for user ${userId}`);
              } else {
                // Update existing conversation's last message time
                await this.env.DB.prepare(`
                  UPDATE conversations 
                  SET last_message_at = ?, updated_at = ?
                  WHERE id = ?
                `).bind(
                  new Date(messageData.timestamp).toISOString(),
                  new Date(messageData.timestamp).toISOString(),
                  existingConv.id
                ).run();
                console.log(`📝 Updated conversation record for user ${userId}`);
              }
            } catch (convError) {
              console.error('Error creating/updating conversation record:', convError);
            }
          }

          // Save message to chat_messages table
          await this.env.DB.prepare(`
            INSERT INTO chat_messages (
              room_id, sender_id, sender_name, sender_type, content, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `).bind(
            messageData.room_id,
            parseInt(messageData.sender_id) || 0,
            messageData.sender_name || 'Unknown User',
            messageData.sender_type === 'support' ? 'support' : 'user',
            messageData.content,
            new Date(messageData.timestamp).toISOString(),
            new Date(messageData.timestamp).toISOString()
          ).run();

          console.log(`💾 Message saved to chat_messages table`);

        } catch (sessionError) {
          console.error('Error saving to chat system:', sessionError);
        }
      }

    } catch (error) {
      console.error('Error saving message to database:', error);
    }
  }

  async getRoomHistory(roomId, limit = 50) {
    try {
      if (!this.env.DB) {
        console.log('💾 Database not available, returning empty history');
        return [];
      }

      // Get recent messages from websocket_messages table
      const messages = await this.env.DB.prepare(`
        SELECT sender_name, sender_type, content, created_at, message_type
        FROM websocket_messages 
        WHERE room_id = ? 
        AND message_type = 'message'
        AND expires_at > datetime('now')
        ORDER BY created_at DESC 
        LIMIT ?
      `).bind(roomId, limit).all();

      return messages.results.reverse(); // Return in chronological order

    } catch (error) {
      console.error('Error getting room history:', error);
      return [];
    }
  }

  async cleanupInactiveRooms() {
    try {
      if (!this.env.DB) {
        return;
      }

      // Mark inactive rooms for cleanup
      await this.env.DB.prepare(`
        UPDATE websocket_rooms 
        SET status = 'cleanup_pending'
        WHERE auto_cleanup_at < datetime('now') 
        AND status = 'active'
        AND connection_count = 0
      `).run();

      // End inactive chat sessions
      await this.env.DB.prepare(`
        UPDATE chat_sessions 
        SET status = 'ended', ended_at = datetime('now')
        WHERE auto_cleanup_at < datetime('now')
        AND status IN ('waiting', 'active')
      `).run();

      // Delete old websocket messages
      await this.env.DB.prepare(`
        DELETE FROM websocket_messages 
        WHERE expires_at < datetime('now')
      `).run();

      console.log('🗑️ Database cleanup completed');

    } catch (error) {
      console.error('Error during database cleanup:', error);
    }
  }
}

// Worker routes: /chat (support chat), /ws (general chat), /test (test page)
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Support chat endpoint - creates rooms like "support-user-123"
    if (url.pathname === "/chat" || url.pathname === "/support") {
      const up = request.headers.get("Upgrade");
      if (!up || up.toLowerCase() !== "websocket") {
        return new Response("Expected a WebSocket upgrade", { status: 426 });
      }
      
      // Get room from query params or create support room
      const userId = url.searchParams.get("user_id");
      const ticketId = url.searchParams.get("ticket_id");
      
      let roomName;
      if (userId) {
        roomName = `support-user-${userId}`;
      } else if (ticketId) {
        roomName = `support-ticket-${ticketId}`;
      } else {
        roomName = `support-${Date.now()}`; // fallback
      }
      
      console.log(`🎯 Creating/joining support chat room: ${roomName}`);
      
      const id = env.CHAT_ROOM.idFromName(roomName);
      const stub = env.CHAT_ROOM.get(id);
      return stub.fetch(request);
    }

    // General chat endpoint
    if (url.pathname === "/ws") {
      const up = request.headers.get("Upgrade");
      if (!up || up.toLowerCase() !== "websocket") {
        return new Response("Expected a WebSocket upgrade", { status: 426 });
      }
      
      const room = url.searchParams.get("room") || "general";
      console.log(`🎯 Creating/joining general chat room: ${room}`);
      
      const id = env.CHAT_ROOM.idFromName(room);
      const stub = env.CHAT_ROOM.get(id);
      return stub.fetch(request);
    }

    // Echo endpoint for testing
    if (url.pathname === "/echo") {
      const up = request.headers.get("Upgrade");
      if (!up || up.toLowerCase() !== "websocket") {
        return new Response("Expected a WebSocket upgrade", { status: 426 });
      }
      
      const pair = new WebSocketPair();
      const client = pair[0], server = pair[1];
      server.accept();
      server.addEventListener("message", (e) => {
        server.send(`echo: ${e.data}`);
      });
      return new Response(null, { status: 101, webSocket: client });
    }

    // API status endpoint
    if (url.pathname === "/status") {
      return new Response(JSON.stringify({
        status: "online",
        service: "HiPet Chat Service",
        endpoints: {
          "/chat": "Support chat with user_id or ticket_id params",
          "/ws": "General chat with room param",
          "/echo": "Echo test endpoint",
          "/test": "Test page"
        },
        features: {
          "auto_cleanup": "5 minutes after last activity",
          "message_history": "Last 50 messages per room",
          "typing_indicators": "Real-time typing status"
        },
        timestamp: new Date().toISOString()
      }), {
        headers: { "content-type": "application/json" }
      });
    }

    return new Response("Not found", { status: 404 });
  }
};
