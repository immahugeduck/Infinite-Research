'use client';

import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Sparkles, Send, Loader2, CheckSquare, Square, StickyNote, FileText, ChevronDown, ChevronUp } from 'lucide-react';
import type { Note, ResearchFile, NoteColor } from '@/types';

interface Props {
  files: ResearchFile[];
  onNoteCreated: (note: Note) => void;
  existingNoteCount: number;
}

const COLORS: NoteColor[] = ['blue', 'purple', 'amber', 'green', 'pink', 'teal'];
let colorIdx = 0;

export default function AIAssistPanel({ files, onNoteCreated, existingNoteCount }: Props) {
  const [prompt, setPrompt] = useState('');
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);
  const [response, setResponse] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [showFiles, setShowFiles] = useState(false);
  const [toast, setToast] = useState('');
  const [sessionId, setSessionId] = useState<string | undefined>();

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const toggleFile = (id: string) =>
    setSelectedFileIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

  const ask = async () => {
    if (!prompt.trim() || streaming) return;
    setStreaming(true);
    setResponse('');

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          sessionId,
          fileIds: selectedFileIds,
        }),
      });

      if (!res.body) throw new Error('No body');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let full = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.text) { full += data.text; setResponse(full); }
            if (data.done && data.sessionId) setSessionId(data.sessionId);
          } catch {}
        }
      }
    } catch (err) {
      console.error(err);
      setResponse('Something went wrong. Please check your API key and try again.');
    } finally {
      setStreaming(false);
    }
  };

  const addToNotes = async (content: string, color?: NoteColor) => {
    const title = prompt.slice(0, 60) || 'Research Note';
    const noteColor = color || COLORS[colorIdx++ % COLORS.length];

    const xBase = 120 + (existingNoteCount % 4) * 40;
    const yBase = 120 + Math.floor(existingNoteCount / 4) * 260;

    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          content,
          color: noteColor,
          pos_x: xBase,
          pos_y: yBase,
          source_file_ids: selectedFileIds,
        }),
      });
      const note = await res.json();
      onNoteCreated({ ...note, source_file_ids: note.source_file_ids || [] });
      showToast('Note added to board ✓');
    } catch {
      showToast('Failed to add note');
    }
  };

  const addFullResponse = () => {
    if (response) addToNotes(response);
  };

  const addSelection = () => {
    const sel = window.getSelection()?.toString();
    if (sel?.trim()) {
      addToNotes(sel.trim());
    } else {
      showToast('Select text in the response first');
    }
  };

  return (
    <div
      className="flex flex-col w-80 shrink-0 h-full relative"
      style={{ background: '#090e20', borderLeft: '1px solid rgba(79,142,247,0.1)' }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-2.5 px-4 py-4 border-b border-white/5"
        style={{ background: 'rgba(79,142,247,0.04)' }}
      >
        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: 'linear-gradient(135deg, #a78bfa, #4f8ef7)' }}
        >
          <Sparkles size={13} className="text-white" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-300">AI Research Assistant</h3>
          <p className="text-[10px] text-slate-600">Generate notes from your documents</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col">
        {/* File selector */}
        <div className="px-3 pt-3 pb-2">
          <button
            onClick={() => setShowFiles((p) => !p)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-150 hover:bg-white/5"
            style={{ border: '1px solid rgba(79,142,247,0.1)' }}
          >
            <div className="flex items-center gap-2">
              <FileText size={13} style={{ color: '#4f8ef7' }} />
              <span className="text-xs text-slate-400">
                {selectedFileIds.length > 0
                  ? `${selectedFileIds.length} file${selectedFileIds.length !== 1 ? 's' : ''} selected`
                  : 'Select context files (optional)'}
              </span>
            </div>
            {showFiles ? (
              <ChevronUp size={12} className="text-slate-600" />
            ) : (
              <ChevronDown size={12} className="text-slate-600" />
            )}
          </button>

          {showFiles && files.length > 0 && (
            <ul className="mt-1.5 flex flex-col gap-0.5 max-h-36 overflow-y-auto">
              {files.map((f) => {
                const sel = selectedFileIds.includes(f.id);
                return (
                  <li
                    key={f.id}
                    onClick={() => toggleFile(f.id)}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer hover:bg-white/5 transition-colors"
                  >
                    {sel ? (
                      <CheckSquare size={12} style={{ color: '#4f8ef7' }} />
                    ) : (
                      <Square size={12} className="text-slate-700" />
                    )}
                    <span className="text-[11px] text-slate-400 truncate">{f.name}</span>
                  </li>
                );
              })}
            </ul>
          )}

          {showFiles && files.length === 0 && (
            <p className="text-[10px] text-slate-600 px-2 py-2 mt-1">
              No files uploaded yet. Go to Research to add documents.
            </p>
          )}
        </div>

        {/* Prompt input */}
        <div className="px-3 pb-3">
          <div
            className="flex flex-col gap-2 p-3 rounded-xl"
            style={{
              background: 'rgba(15, 24, 48, 0.7)',
              border: '1px solid rgba(79,142,247,0.12)',
            }}
          >
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); }
              }}
              placeholder="Ask a question or request a summary…&#10;e.g. Summarize the key findings"
              rows={3}
              className="bg-transparent text-xs text-slate-200 placeholder-slate-700 resize-none outline-none leading-relaxed"
              disabled={streaming}
            />
            <div className="flex justify-end">
              <button
                onClick={ask}
                disabled={!prompt.trim() || streaming}
                className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-all duration-150 disabled:opacity-30 hover:scale-105 active:scale-95"
                style={{
                  background: 'linear-gradient(135deg, #a78bfa, #4f8ef7)',
                  color: '#fff',
                  boxShadow: '0 0 10px rgba(167,139,250,0.3)',
                }}
              >
                {streaming ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Sparkles size={12} />
                )}
                {streaming ? 'Thinking…' : 'Ask AI'}
              </button>
            </div>
          </div>
        </div>

        {/* Response */}
        {(response || streaming) && (
          <div className="px-3 pb-3 flex flex-col gap-2">
            <div
              className="p-3 rounded-xl text-xs leading-relaxed overflow-y-auto max-h-64"
              style={{
                background: 'rgba(10, 15, 35, 0.8)',
                border: '1px solid rgba(79,142,247,0.1)',
                color: '#c7d8f8',
              }}
            >
              <div className="research-prose">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{response || ' '}</ReactMarkdown>
              </div>
              {streaming && (
                <span
                  className="inline-block w-1.5 h-3.5 ml-0.5 align-middle rounded-sm animate-pulse"
                  style={{ background: '#a78bfa' }}
                />
              )}
            </div>

            {!streaming && response && (
              <div className="flex gap-2">
                <button
                  onClick={addFullResponse}
                  className="flex-1 flex items-center justify-center gap-1.5 text-[11px] font-medium py-2 rounded-lg transition-all duration-150 hover:scale-105"
                  style={{
                    background: 'linear-gradient(135deg, rgba(167,139,250,0.2) 0%, rgba(79,142,247,0.15) 100%)',
                    border: '1px solid rgba(167,139,250,0.25)',
                    color: '#a78bfa',
                  }}
                >
                  <StickyNote size={11} />
                  Add All
                </button>
                <button
                  onClick={addSelection}
                  className="flex-1 flex items-center justify-center gap-1.5 text-[11px] font-medium py-2 rounded-lg transition-all duration-150 hover:scale-105"
                  style={{
                    background: 'rgba(79,142,247,0.08)',
                    border: '1px solid rgba(79,142,247,0.15)',
                    color: '#60a5fa',
                  }}
                >
                  <StickyNote size={11} />
                  Add Selection
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tip */}
        {!response && !streaming && (
          <div className="px-4 py-4 mt-2">
            <div
              className="p-3 rounded-xl"
              style={{ background: 'rgba(167,139,250,0.05)', border: '1px solid rgba(167,139,250,0.1)' }}
            >
              <p className="text-[10px] text-slate-600 leading-relaxed">
                <span className="text-violet-400 font-medium">Tip:</span> Select specific documents as context, ask your question, then add the AI response directly to your notes board. You can also select text from the response to add just that portion.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div
          className="absolute bottom-4 left-3 right-3 text-center px-4 py-2 rounded-xl text-xs font-medium pointer-events-none animate-fade-in"
          style={{
            background: 'linear-gradient(135deg, rgba(167,139,250,0.9), rgba(79,142,247,0.9))',
            color: '#fff',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
