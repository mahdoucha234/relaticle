'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import MarkdownRenderer from './MarkdownRenderer';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTIONS = [
  { label: 'Software Engineers', desc: 'in San Francisco Bay Area', query: 'Find me software engineers in San Francisco' },
  { label: 'Marketing Directors', desc: 'at Fortune 500 companies', query: 'Search for marketing directors at Fortune 500 companies' },
  { label: 'Fintech CTOs', desc: 'based in New York City', query: 'Find CTOs in the fintech industry in New York' },
  { label: 'Product Designers', desc: 'working in London, UK', query: 'Look for senior product designers in London UK' },
];

export default function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const sendMessage = async (content: string) => {
    if (!content.trim() || isLoading) return;

    const userMessage: Message = { role: 'user', content: content.trim() };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages }),
      });

      if (!response.ok) throw new Error('Failed to get response');

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No reader');

      const decoder = new TextDecoder();
      let assistantContent = '';
      let buffer = '';

      setMessages([...newMessages, { role: 'assistant', content: '' }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data: ')) continue;
          const data = trimmed.slice(6);
          if (data === '[DONE]') continue;

          try {
            const parsed = JSON.parse(data);
            if (parsed.content) {
              assistantContent += parsed.content;
              setMessages([...newMessages, { role: 'assistant', content: assistantContent }]);
            }
          } catch {
            // skip
          }
        }
      }
    } catch (error) {
      console.error('Error:', error);
      setMessages([
        ...newMessages,
        {
          role: 'assistant',
          content: 'I encountered an error while searching for leads. Please try again.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <div className="chat-layout">
      {/* Ambient background */}
      <div className="ambient-bg" />

      {/* Header */}
      <header className="chat-header">
        <div className="header-inner">
          <div className="header-left">
            <div className="avatar-container">
              <div className="avatar">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </div>
              <div className="status-dot" />
            </div>
            <div className="header-text">
              <h1 className="header-title">LeadsRep</h1>
              <span className="header-subtitle">AI Lead Generation</span>
            </div>
          </div>
          <div className="header-right">
            <span className="pulse-dot" />
            <span className="status-text">Active</span>
          </div>
        </div>
      </header>

      {/* Messages */}
      <main className="chat-messages">
        <div className="messages-inner">
          {messages.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon-wrapper">
                <div className="empty-icon">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                </div>
                <div className="empty-icon-ring" />
                <div className="empty-icon-ring delay" />
              </div>

              <h2 className="empty-title">Find Your Next Lead</h2>
              <p className="empty-desc">
                Tell me who you are looking for. I will search LinkedIn and bring back real profiles with direct links.
              </p>

              <div className="suggestions-grid">
                {SUGGESTIONS.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => sendMessage(s.query)}
                    className="suggestion-card"
                  >
                    <span className="suggestion-num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="suggestion-label">{s.label}</span>
                    <span className="suggestion-desc">{s.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="message-list">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`message-row ${message.role === 'user' ? 'message-user' : 'message-assistant'}`}
                >
                  {message.role === 'assistant' && (
                    <div className="message-avatar">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8" />
                        <path d="m21 21-4.3-4.3" />
                      </svg>
                    </div>
                  )}
                  <div className={`message-bubble ${message.role === 'user' ? 'bubble-user' : 'bubble-assistant'}`}>
                    {message.role === 'user' ? (
                      <p className="user-text">{message.content}</p>
                    ) : (
                      <div className="assistant-content">
                        {message.content ? (
                          <MarkdownRenderer content={message.content} />
                        ) : (
                          <div className="typing-indicator">
                            <span /><span /><span />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {isLoading && messages[messages.length - 1]?.role === 'user' && (
                <div className="message-row message-assistant">
                  <div className="message-avatar">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="8" />
                      <path d="m21 21-4.3-4.3" />
                    </svg>
                  </div>
                  <div className="message-bubble bubble-assistant">
                    <div className="loading-state">
                      <div className="typing-indicator">
                        <span /><span /><span />
                      </div>
                      <p className="loading-text">Searching for leads...</p>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </main>

      {/* Input */}
      <footer className="chat-input-area">
        <div className="input-inner">
          <form onSubmit={handleSubmit} className="input-form">
            <div className="input-wrapper">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe the leads you're looking for..."
                rows={1}
                className="chat-textarea"
                disabled={isLoading}
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="send-button"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
              </button>
            </div>
          </form>
          <p className="input-hint">
            LeadsRep searches LinkedIn profiles and presents results directly. Press Enter to send.
          </p>
        </div>
      </footer>
    </div>
  );
}
