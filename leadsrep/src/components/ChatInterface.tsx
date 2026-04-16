'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import MarkdownRenderer from './MarkdownRenderer';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTIONS = [
  'Find me software engineers in San Francisco',
  'Search for marketing managers at Google',
  'Find CTOs in the fintech industry in New York',
  'Look for product designers in London, UK',
  'Find AI/ML researchers in Bangalore, India',
];

export default function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Mouse flashlight effect
  useEffect(() => {
    const container = chatContainerRef.current;
    if (!container) return;
    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      container.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
      container.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
    };
    container.addEventListener('mousemove', handleMouseMove);
    return () => container.removeEventListener('mousemove', handleMouseMove);
  }, []);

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
          content: 'Sorry, I encountered an error while processing your request. Please try again.',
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
    <div className="flex flex-col h-screen bg-[#F2EFEA]">
      {/* Background image overlay */}
      <div className="fixed inset-0 z-0">
        <img
          src="https://hoirqrkdgbmvpwutwuwj.supabase.co/storage/v1/object/public/assets/assets/b9fef1af-7076-41f8-94ac-87cf3a20563d_3840w.jpg"
          alt="Background"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-[#F2EFEA]/85 backdrop-blur-sm" />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-black/5 bg-white/40 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-[#2C2824] flex items-center justify-center">
                <svg className="w-5 h-5 text-[#F2EFEA]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                </svg>
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white" />
            </div>
            <div>
              <h1 className="text-lg font-light tracking-tight text-[#2C2824]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                LeadsRep
              </h1>
              <p className="text-xs text-[#2C2824]/50" style={{ fontFamily: "'Geist Sans', sans-serif" }}>
                AI-Powered Lead Generation
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#2C2824]/40">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span style={{ fontFamily: "'Geist Sans', sans-serif" }}>Online</span>
          </div>
        </div>
      </header>

      {/* Chat Area */}
      <div
        ref={chatContainerRef}
        className="chat-container relative z-10 flex-1 overflow-y-auto"
      >
        <div className="max-w-5xl mx-auto px-6 py-8">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
              <div className="relative mb-8">
                <div className="w-20 h-20 rounded-full bg-[#2C2824] flex items-center justify-center">
                  <svg className="w-10 h-10 text-[#F2EFEA]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                  </svg>
                </div>
                <div className="sonar-ring absolute inset-0 rounded-full border border-[#C48C56]" />
              </div>
              <h2
                className="text-4xl md:text-5xl tracking-tighter font-light text-[#2C2824] mb-4"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Find Your Next Lead
              </h2>
              <p
                className="text-[#2C2824]/50 max-w-md mb-12 text-base font-light"
                style={{ fontFamily: "'Geist Sans', sans-serif" }}
              >
                Describe who you are looking for and I will generate targeted LinkedIn search strategies to help you find the right professionals.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-w-3xl w-full">
                {SUGGESTIONS.map((suggestion, i) => (
                  <button
                    key={i}
                    onClick={() => sendMessage(suggestion)}
                    className="card-flashlight group text-left p-4 rounded-xl bg-white/40 backdrop-blur-md border border-black/5 hover:border-black/10 transition-all duration-300 hover:scale-[1.02]"
                  >
                    <div className="relative z-10">
                      <span
                        className="text-[10px] uppercase tracking-widest text-[#2C2824]/30 block mb-1.5"
                        style={{ fontFamily: "'Geist Sans', sans-serif" }}
                      >
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <p
                        className="text-sm text-[#2C2824]/80 font-light leading-snug"
                        style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                      >
                        {suggestion}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] ${
                      message.role === 'user'
                        ? 'bg-[#2C2824] text-[#F2EFEA] rounded-2xl rounded-br-md px-5 py-3.5'
                        : 'card-flashlight rounded-2xl rounded-bl-md px-5 py-4'
                    }`}
                  >
                    {message.role === 'user' ? (
                      <p className="text-sm leading-relaxed" style={{ fontFamily: "'Geist Sans', sans-serif" }}>
                        {message.content}
                      </p>
                    ) : (
                      <div className="relative z-10 prose-sm">
                        <MarkdownRenderer content={message.content} />
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {isLoading && messages[messages.length - 1]?.role === 'user' && (
                <div className="flex justify-start">
                  <div className="card-flashlight rounded-2xl rounded-bl-md px-5 py-4">
                    <div className="relative z-10 flex items-center gap-2">
                      <div className="flex gap-1">
                        <div className="w-2 h-2 rounded-full bg-[#2C2824]/30 animate-bounce [animation-delay:0ms]" />
                        <div className="w-2 h-2 rounded-full bg-[#2C2824]/30 animate-bounce [animation-delay:150ms]" />
                        <div className="w-2 h-2 rounded-full bg-[#2C2824]/30 animate-bounce [animation-delay:300ms]" />
                      </div>
                      <span className="text-xs text-[#2C2824]/40 ml-2" style={{ fontFamily: "'Geist Sans', sans-serif" }}>
                        Searching for leads...
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input Area */}
      <div className="relative z-10 border-t border-black/5 bg-white/40 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <form onSubmit={handleSubmit} className="flex items-end gap-3">
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe the leads you're looking for..."
                rows={1}
                className="w-full resize-none rounded-xl bg-white/60 backdrop-blur-md border border-black/5 px-4 py-3 text-sm text-[#2C2824] placeholder:text-[#2C2824]/30 focus:outline-none focus:ring-2 focus:ring-[#2C2824]/10 focus:border-transparent transition-all"
                style={{
                  fontFamily: "'Geist Sans', sans-serif",
                  minHeight: '44px',
                  maxHeight: '120px',
                }}
                disabled={isLoading}
              />
            </div>
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="flex-shrink-0 w-11 h-11 rounded-xl bg-[#2C2824] text-[#F2EFEA] flex items-center justify-center hover:bg-[#2C2824]/90 disabled:opacity-30 disabled:cursor-not-allowed transition-all hover:scale-105 active:scale-95"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
              </svg>
            </button>
          </form>
          <p className="text-center text-[10px] text-[#2C2824]/25 mt-2" style={{ fontFamily: "'Geist Sans', sans-serif" }}>
            LeadsRep generates LinkedIn search URLs. Results depend on your LinkedIn account access level.
          </p>
        </div>
      </div>
    </div>
  );
}
