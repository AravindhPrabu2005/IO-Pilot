import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { 
  Send, 
  Cpu, 
  RefreshCw, 
  ChevronDown,
  ChevronUp,
  Power
} from 'lucide-react';

const API_BASE = 'http://localhost:5000/api';

export default function Dashboard() {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [liveLogs, setLiveLogs] = useState([]);
  const [expandedTools, setExpandedTools] = useState({});

  const chatEndRef = useRef(null);
  const socketRef = useRef(null);
  const inputRef = useRef(null);

  // Helper for Authorization Headers
  const getHeaders = () => {
    return {
      'Content-Type': 'application/json',
    };
  };

  const fetchChatHistory = async () => {
    try {
      const res = await fetch(`${API_BASE}/chat/history`, { headers: getHeaders() });
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } catch (err) {
      console.error('Error fetching chat history:', err);
    }
  };

  // Fetch chat history on load
  useEffect(() => {
    fetchChatHistory();

    // Connect to WebSocket server
    socketRef.current = io('http://localhost:5000');

    socketRef.current.on('connect', () => {
      console.log('Connected to WebSocket server');
    });

    // Live agent tool executions
    socketRef.current.on('agent-tool-call', (toolCall) => {
      setLiveLogs((prev) => [...prev, toolCall]);
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  // Scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking, liveLogs]);

  // Auto-focus input on mount and whenever thinking ends
  useEffect(() => {
    if (!isThinking) {
      inputRef.current?.focus();
    }
  }, [isThinking]);


  // Send Message to AI Agent
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || isThinking) return;

    const userText = inputText;
    setInputText('');
    setIsThinking(true);
    setLiveLogs([]);
    
    // Maintain active focus on input box
    setTimeout(() => inputRef.current?.focus(), 10);

    // Add user message locally first for instant feedback
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: userText, createdAt: new Date() },
    ]);

    try {
      const res = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ message: userText }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to send message');
      }

      // Replace messages with response (since it includes DB IDs and logs)
      setMessages((prev) => {
        // Remove the temporary local message and use the saved database records
        const filtered = prev.filter((m) => m._id);
        return [...filtered, data.userMessage, data.assistantMessage];
      });
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Sorry, I encountered an error: ${err.message}. Please verify your connection or check that the Groq API key is set.`,
          createdAt: new Date(),
        },
      ]);
    } finally {
      setIsThinking(false);
      setLiveLogs([]);
    }
  };

  // Stop all active device actions and clear timers
  const handleStopAll = async () => {
    try {
      const res = await fetch(`${API_BASE}/devices/stop`, {
        method: 'POST',
        headers: getHeaders(),
      });
      if (res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: '🛑 Stopped all active blinking and turned off all lights.',
            createdAt: new Date(),
            _id: Math.random().toString(),
          },
        ]);
      }
    } catch (err) {
      console.error('Stop all devices error:', err);
    }
  };

  // Clear chat logs
  const handleClearHistory = async () => {
    if (!window.confirm('Clear all conversation logs?')) return;
    try {
      const res = await fetch(`${API_BASE}/chat/history`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      if (res.ok) {
        setMessages([]);
      }
    } catch (err) {
      console.error('Clear chat history error:', err);
    }
  };

  // Toggle tool call view details
  const toggleToolDetails = (index) => {
    setExpandedTools((prev) => ({ ...prev, [index]: !prev[index] }));
  };


  return (
    <div className="app-container">
      <header className="chat-header-main">
        <div className="brand">
          <h1>IO-Pilot</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button 
            onClick={handleStopAll} 
            style={{
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '6px',
              padding: '6px 12px',
              color: '#f87171',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.85rem',
              fontWeight: '600',
              transition: 'var(--transition-normal)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.25)';
              e.currentTarget.style.borderColor = '#f87171';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.15)';
              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.3)';
            }}
          >
            <Power size={14} />
            Stop All
          </button>
          {messages.length > 0 && (
            <button 
              onClick={handleClearHistory} 
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.85rem',
                fontWeight: '500'
              }}
            >
              <RefreshCw size={14} />
              Clear Chat
            </button>
          )}
          <div className="user-badge">
            IO-Pilot
          </div>
        </div>
      </header>

      <div className="main-content">
        <div className="chat-panel">
          <div className="chat-messages">
            {messages.length === 0 ? (
              <div className="welcome-container">
                <Cpu size={40} color="#09090b" style={{ marginBottom: '16px' }} />
                <p className="welcome-title">How can I help you today?</p>
                <p className="welcome-subtitle">
                  Ask me to toggle devices, turn on the lights, blink LEDs, or set room group states.
                </p>
              </div>
            ) : (
              messages.map((msg, index) => (
                <div key={index} className={`message-bubble ${msg.role}`}>
                  <div className="message-content">
                    <p>{msg.content}</p>
                  </div>
                </div>
              ))
            )}

            {/* Live Thinking Status & logs */}
            {isThinking && (
              <>
                {liveLogs.map((log, lIdx) => (
                  <div key={`log-${lIdx}`} className="thinking-log">
                    <div className="spinner"></div>
                    <span>
                      Executing tool: <strong>{log.name}()</strong> with args: <code>{JSON.stringify(log.arguments)}</code>
                    </span>
                  </div>
                ))}
                
                <div className="thinking-log">
                  <div className="spinner"></div>
                  <span>Agent is processing next action...</span>
                </div>
              </>
            )}
            
            <div ref={chatEndRef} />
          </div>

          <div className="chat-input-form-container">
            <form onSubmit={handleSendMessage} className="chat-input-form">
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Message IO-Pilot..."
                className="chat-input"
                autoFocus
              />
              <button type="submit" className="send-btn" disabled={isThinking || !inputText.trim()}>
                <Send size={16} />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
