'use client';

import { useState, useRef, useEffect } from 'react';
import { X, GripHorizontal, Palette } from 'lucide-react';
import type { Note, NoteColor } from '@/types';

const COLORS: NoteColor[] = ['blue', 'purple', 'amber', 'green', 'pink', 'red', 'teal', 'slate'];

interface Props {
  note: Note;
  onMouseDown: (e: React.MouseEvent, id: string) => void;
  onUpdate: (id: string, changes: Partial<Note>) => void;
  onDelete: (id: string) => void;
}

export default function StickyNote({ note, onMouseDown, onUpdate, onDelete }: Props) {
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(note.title);
  const [editContent, setEditContent] = useState(note.content);
  const [showPalette, setShowPalette] = useState(false);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setEditTitle(note.title);
    setEditContent(note.content);
  }, [note.title, note.content]);

  useEffect(() => {
    if (editing && contentRef.current) {
      contentRef.current.focus();
    }
  }, [editing]);

  const save = () => {
    setEditing(false);
    setShowPalette(false);
    if (editTitle !== note.title || editContent !== note.content) {
      onUpdate(note.id, { title: editTitle, content: editContent });
      fetch(`/api/notes/${note.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editTitle, content: editContent }),
      }).catch(console.error);
    }
  };

  const changeColor = (color: NoteColor) => {
    setShowPalette(false);
    onUpdate(note.id, { color });
    fetch(`/api/notes/${note.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ color }),
    }).catch(console.error);
  };

  const handleDelete = () => {
    onDelete(note.id);
    fetch(`/api/notes/${note.id}`, { method: 'DELETE' }).catch(console.error);
  };

  const colorClass = `note-${note.color}`;

  return (
    <div
      className={`absolute rounded-2xl overflow-hidden flex flex-col select-none shadow-2xl ${colorClass}`}
      style={{
        left: note.pos_x,
        top: note.pos_y,
        width: note.width,
        height: note.height,
        background: 'var(--note-bg)',
        border: '1.5px solid var(--note-border)',
        boxShadow: `0 4px 30px rgba(0,0,0,0.5), 0 0 0 1px var(--note-border), 0 0 20px color-mix(in srgb, var(--note-border) 15%, transparent)`,
        zIndex: editing ? 100 : 10,
        minWidth: 220,
        minHeight: 160,
      }}
    >
      {/* Drag handle / header */}
      <div
        className="flex items-center gap-2 px-3 py-2.5 cursor-grab active:cursor-grabbing shrink-0"
        style={{
          background: 'rgba(0,0,0,0.25)',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
        }}
        onMouseDown={(e) => {
          if (editing) return;
          onMouseDown(e, note.id);
        }}
      >
        <GripHorizontal size={12} style={{ color: 'var(--note-header)', opacity: 0.6 }} className="shrink-0" />

        {editing ? (
          <input
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onMouseDown={(e) => e.stopPropagation()}
            className="flex-1 bg-transparent text-xs font-semibold outline-none"
            style={{ color: 'var(--note-header)' }}
            placeholder="Note title…"
          />
        ) : (
          <span
            className="flex-1 text-xs font-semibold truncate cursor-text"
            style={{ color: 'var(--note-header)' }}
            onDoubleClick={() => setEditing(true)}
          >
            {note.title || 'Note'}
          </span>
        )}

        {/* Palette toggle */}
        <button
          className="p-0.5 rounded opacity-50 hover:opacity-100 transition-opacity"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); setShowPalette((p) => !p); }}
        >
          <Palette size={11} style={{ color: 'var(--note-header)' }} />
        </button>

        {/* Delete */}
        <button
          className="p-0.5 rounded opacity-50 hover:opacity-100 transition-opacity"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); handleDelete(); }}
        >
          <X size={11} style={{ color: 'var(--note-header)' }} />
        </button>
      </div>

      {/* Color palette */}
      {showPalette && (
        <div
          className="flex items-center gap-1.5 px-3 py-2 shrink-0"
          style={{ background: 'rgba(0,0,0,0.3)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}
        >
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => changeColor(c)}
              className={`w-4 h-4 rounded-full transition-transform hover:scale-125 note-${c}`}
              style={{
                background: 'var(--note-border)',
                boxShadow: note.color === c ? '0 0 0 2px rgba(255,255,255,0.6)' : 'none',
              }}
              title={c}
            />
          ))}
        </div>
      )}

      {/* Content */}
      <div
        className="flex-1 px-3 py-2.5 overflow-hidden"
        onDoubleClick={() => !editing && setEditing(true)}
      >
        {editing ? (
          <textarea
            ref={contentRef}
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            onMouseDown={(e) => e.stopPropagation()}
            onBlur={save}
            onKeyDown={(e) => {
              if (e.key === 'Escape') save();
            }}
            className="w-full h-full bg-transparent text-xs leading-relaxed resize-none outline-none"
            style={{ color: 'var(--note-text)' }}
            placeholder="Note content… (double-click to edit)"
          />
        ) : (
          <p
            className="text-xs leading-relaxed whitespace-pre-wrap break-words overflow-hidden"
            style={{
              color: 'var(--note-text)',
              display: '-webkit-box',
              WebkitLineClamp: 12,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {note.content || (
              <span style={{ opacity: 0.3 }}>Double-click to edit…</span>
            )}
          </p>
        )}
      </div>

      {/* Source tag */}
      {note.source_file_ids?.length > 0 && (
        <div
          className="px-3 py-1.5 shrink-0"
          style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
        >
          <span className="text-[9px]" style={{ color: 'var(--note-header)', opacity: 0.6 }}>
            From {note.source_file_ids.length} document{note.source_file_ids.length !== 1 ? 's' : ''}
          </span>
        </div>
      )}
    </div>
  );
}
