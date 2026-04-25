'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send, Loader2, Bot, User, StickyNote, Trash2, FileText } from 'lucide-react';
import type { ChatMessage, ResearchFile } from '@/types';

interface Props {
  selectedFileIds: string[];
  selectedFiles: ResearchFile[];
  sessionId: string | undefined;
  onSessionChange: (id: string) => void;
}

function MessageBubble({
  msg,
  onAddToNotes,
}: {
  msg: ChatMessage;
  onAddToNotes: (content: string) => void;
}) {
  const isUser = msg.role === 'user';
  return (
    <div className={`flex gap-3 animate-fade-in ${isUser ? 'flex-row-reverse' : ''}`}>
      {/* Avatar */}
      <div
        className="flex items-center justify-center w-7 h-7 rounded-lg shrink-0 mt-0.5"
        style={{
          background: isUser
            ? 'linear-gradient(135deg, #4f8ef7, #818cf8)'
            : 'linear-gradient(135deg, #a78bfa, #ec4899)',
          boxShadow: isUser
            ? '0 0 10px rgba(79,142,247,0.3)'
            : '0 0 10px rgba(167,139,250,0.3)',
        }}
      >
        {isUser ? (
          <User size={13} className="text-white" />
        ) : (
          <Bot size={13} className="text-white" />
        )}
      </div>

      {/* Bubble */}
      <div className={`flex flex-col gap-1.5 max-w-[80%] ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className="px-4 py-3 rounded-2xl text-sm leading-relaxed"
          style={
            isUser
              ? {
                  background: 'linear-gradient(135deg, rgba(79,142,247,0.22) 0%, rgba(129,140,248,0.14) 100%)',
                  border: '1px solid rgba(79,142,247,0.25)',
                  color: '#c7d8f8',
                }
              : {
                  background: 'rgba(15, 24, 48, 0.7)',
                  border: '1px solid rgba(79,142,247,0.1)',
                  color: '#e2e8f0',
                }
          }
        >
          {isUser ? (
            <p>{msg.content}</p>
          ) : (
            <div className="research-prose">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
            </div>
          )}
        </div>

        {/* Add to notes (assistant only) */}
        {!isUser && (
          <button
            onClick={() => onAddToNotes(msg.content)}
            className="flex items-center gap-1.5 text-[11px] text-slate-600 hover:text-violet-400 transition-colors px-1"
          >
            <StickyNote size={11} />
            Add to Notes
          </button>
        )}
      </div>
    </div>
  );
}

function StreamingBubble({ content }: { content: string }) {
  return (
    <div className="flex gap-3 animate-fade-in">
      <div
        className="flex items-center justify-center w-7 h-7 rounded-lg shrink-0 mt-0.5"
        style={{
          background: 'linear-gradient(135deg, #a78bfa, #ec4899)',
          boxShadow: '0 0 10px rgba(167,139,250,0.3)',
        }}
      >
        <Bot size={13} className="text-white" />
      </div>
      <div
        className="flex-1 px-4 py-3 rounded-2xl text-sm"
        style={{
          background: 'rgba(15, 24, 48, 0.7)',
          border: '1px solid rgba(79,142,247,0.1)',
        }}
      >
        <div className="research-prose">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{content || ' '}</ReactMarkdown>
        </div>
        <span
          className="inline-block w-1.5 h-4 ml-0.5 align-middle rounded-sm animate-pulse"
          style={{ background: '#4f8ef7', marginTop: '-2px' }}
        />
      </div>
    </div>
  );
}

export default function ChatInterface({ selectedFileIds, selectedFiles, sessionId, onSessionChange }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [toast, setToast] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const addToNotes = async (content: string) => {
    const title = content.split('\n')[0].replace(/^#+\s*/, '').slice(0, 60) || 'Research Note';
    try {
      await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          content,
          color: 'purple',
          source_file_ids: selectedFileIds,
        }),
      });
      showToast('Note added to board');
    } catch {
      showToast('Failed to add note');
    }
  };

  const clearSession = async () => {
    if (!sessionId) return;
    try {
      await fetch('/api/chat', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });
    } catch {}
    setMessages([]);
    onSessionChange('');
  };

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || isStreaming) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsStreaming(true);
    setStreamingContent('');

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, sessionId, fileIds: selectedFileIds }),
      });

      if (!res.body) throw new Error('No response body');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let full = '';
      let newSessionId = sessionId;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.text) {
              full += data.text;
              setStreamingContent(full);
            }
            if (data.done && data.sessionId) {
              newSessionId = data.sessionId;
              onSessionChange(data.sessionId);
            }
          } catch {}
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: full,
          created_at: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: 'Sorry, something went wrong. Please try again.',
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsStreaming(false);
      setStreamingContent('');
    }
  }, [input, isStreaming, sessionId, selectedFileIds, onSessionChange]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex flex-col flex-1 h-full overflow-hidden relative">
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-3.5 border-b border-white/5 shrink-0"
        style={{ background: 'rgba(9,14,32,0.8)' }}
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-semibold text-slate-300">Research Chat</h2>
          {selectedFiles.length > 0 ? (
            <div className="flex items-center gap-1.5 flex-wrap">
              {selectedFiles.map((f) => (
                <span
                  key={f.id}
                  className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full"
                  style={{
                    background: 'rgba(79,142,247,0.12)',
                    border: '1px solid rgba(79,142,247,0.2)',
                    color: '#60a5fa',
                  }}
                >
                  <FileText size={9} />
                  {f.name.length > 24 ? f.name.slice(0, 22) + '…' : f.name}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-slate-600">No documents in context — select files from the library</p>
          )}
        </div>

        {messages.length > 0 && (
          <button
            onClick={clearSession}
            title="Clear conversation"
            className="p-1.5 rounded-lg text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-all duration-150"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-5">
        {messages.length === 0 && !isStreaming && (
          <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, rgba(79,142,247,0.15) 0%, rgba(167,139,250,0.1) 100%)',
                border: '1px solid rgba(79,142,247,0.2)',
              }}
            >
              <Bot size={28} style={{ color: '#4f8ef7' }} />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-300 mb-1">Ready to Research</h3>
              <p className="text-sm text-slate-600 max-w-xs">
                {selectedFiles.length > 0
                  ? `Ask me anything about your ${selectedFiles.length} selected document${selectedFiles.length !== 1 ? 's' : ''}`
                  : 'Select documents from the library, then ask questions about them'}
              </p>
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <MessageBubble key={msg.id} msg={msg} onAddToNotes={addToNotes} />
        ))}

        {isStreaming && <StreamingBubble content={streamingContent} />}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div
        className="px-4 py-4 border-t border-white/5 shrink-0"
        style={{ background: 'rgba(9,14,32,0.8)' }}
      >
        <div
          className="flex items-end gap-3 px-4 py-3 rounded-2xl"
          style={{
            background: 'rgba(15, 24, 48, 0.8)',
            border: '1px solid rgba(79,142,247,0.15)',
          }}
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              selectedFiles.length > 0
                ? 'Ask about your research documents…'
                : 'Select documents first, or ask a general question…'
            }
            rows={1}
            className="flex-1 bg-transparent text-sm text-slate-200 placeholder-slate-600 resize-none outline-none leading-relaxed"
            style={{ maxHeight: '120px', overflowY: 'auto' }}
            disabled={isStreaming}
            onInput={(e) => {
              const t = e.target as HTMLTextAreaElement;
              t.style.height = 'auto';
              t.style.height = Math.min(t.scrollHeight, 120) + 'px';
            }}
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || isStreaming}
            className="flex items-center justify-center w-8 h-8 rounded-xl shrink-0 transition-all duration-150 disabled:opacity-30"
            style={{
              background: input.trim() && !isStreaming
                ? 'linear-gradient(135deg, #4f8ef7, #818cf8)'
                : 'rgba(79,142,247,0.2)',
              boxShadow: input.trim() && !isStreaming ? '0 0 12px rgba(79,142,247,0.4)' : 'none',
            }}
          >
            {isStreaming ? (
              <Loader2 size={14} className="text-white animate-spin" />
            ) : (
              <Send size={14} className="text-white" />
            )}
          </button>
        </div>
        <p className="text-[10px] text-slate-700 mt-2 text-center">
          Shift+Enter for newline · Enter to send
        </p>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className="absolute bottom-24 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl text-xs font-medium animate-fade-in pointer-events-none"
          style={{
            background: 'linear-gradient(135deg, rgba(79,142,247,0.9), rgba(167,139,250,0.9))',
            color: '#fff',
            boxShadow: '0 4px 20px rgba(79,142,247,0.3)',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
