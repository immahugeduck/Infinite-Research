'use client';

import { useState, useRef, useCallback } from 'react';
import { Plus, Download, PanelRightClose, PanelRightOpen, Move } from 'lucide-react';
import StickyNote from './StickyNote';
import type { Note, NoteColor } from '@/types';

interface Props {
  notes: Note[];
  onNoteUpdated: (id: string, changes: Partial<Note>) => void;
  onNoteDeleted: (id: string) => void;
  onAddNote: (note: Note) => void;
  panelOpen: boolean;
  onTogglePanel: () => void;
}

interface DragState {
  noteId: string;
  startMouseX: number;
  startMouseY: number;
  startNoteX: number;
  startNoteY: number;
}

interface PanState {
  startX: number;
  startY: number;
  startOffsetX: number;
  startOffsetY: number;
}

const NOTE_COLORS: NoteColor[] = ['blue', 'purple', 'amber', 'green', 'pink', 'teal'];
let colorIndex = 0;

export default function NotesCanvas({
  notes, onNoteUpdated, onNoteDeleted, onAddNote, panelOpen, onTogglePanel,
}: Props) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<DragState | null>(null);
  const [panning, setPanning] = useState<PanState | null>(null);
  const [addingNote, setAddingNote] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);

  const handleNoteMouseDown = (e: React.MouseEvent, noteId: string) => {
    e.stopPropagation();
    const note = notes.find((n) => n.id === noteId);
    if (!note) return;
    setDragging({
      noteId,
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startNoteX: note.pos_x,
      startNoteY: note.pos_y,
    });
  };

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (dragging) {
        const dx = e.clientX - dragging.startMouseX;
        const dy = e.clientY - dragging.startMouseY;
        onNoteUpdated(dragging.noteId, {
          pos_x: Math.max(0, dragging.startNoteX + dx),
          pos_y: Math.max(0, dragging.startNoteY + dy),
        });
      } else if (panning) {
        const dx = e.clientX - panning.startX;
        const dy = e.clientY - panning.startY;
        setOffset({ x: panning.startOffsetX + dx, y: panning.startOffsetY + dy });
      }
    },
    [dragging, panning, onNoteUpdated]
  );

  const handleMouseUp = useCallback(async () => {
    if (dragging) {
      const note = notes.find((n) => n.id === dragging.noteId);
      if (note) {
        fetch(`/api/notes/${dragging.noteId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pos_x: note.pos_x, pos_y: note.pos_y }),
        }).catch(console.error);
      }
      setDragging(null);
    }
    setPanning(null);
  }, [dragging, notes]);

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setPanning({
      startX: e.clientX,
      startY: e.clientY,
      startOffsetX: offset.x,
      startOffsetY: offset.y,
    });
  };

  const createNote = async () => {
    if (addingNote) return;
    setAddingNote(true);

    // Place new note in center of viewport, adjusted for canvas offset
    const rect = canvasRef.current?.getBoundingClientRect();
    const cx = rect ? (rect.width / 2 - offset.x - 150) : 200 + notes.length * 20;
    const cy = rect ? (rect.height / 2 - offset.y - 110) : 200 + notes.length * 20;
    const color = NOTE_COLORS[colorIndex % NOTE_COLORS.length];
    colorIndex++;

    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'New Note',
          content: '',
          color,
          pos_x: Math.max(20, cx),
          pos_y: Math.max(20, cy),
        }),
      });
      const note = await res.json();
      onAddNote({ ...note, source_file_ids: note.source_file_ids || [] });
    } catch (err) {
      console.error(err);
    } finally {
      setAddingNote(false);
    }
  };

  const exportPDF = async () => {
    if (notes.length === 0) return;
    const { jsPDF } = await import('jspdf');

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = 210;
    const margin = 18;
    const colW = pageW - margin * 2;

    // Title page
    doc.setFillColor(7, 9, 26);
    doc.rect(0, 0, 210, 297, 'F');
    doc.setFontSize(26);
    doc.setTextColor(79, 142, 247);
    doc.text('Research Notes', margin, 35);
    doc.setFontSize(11);
    doc.setTextColor(100, 116, 139);
    doc.text(`Exported ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, margin, 44);
    doc.setFontSize(11);
    doc.setTextColor(148, 163, 184);
    doc.text(`${notes.length} note${notes.length !== 1 ? 's' : ''}`, margin, 52);

    // Draw separator line
    doc.setDrawColor(79, 142, 247);
    doc.setLineWidth(0.4);
    doc.line(margin, 58, pageW - margin, 58);

    let y = 68;

    const COLOR_RGB: Record<string, [number, number, number]> = {
      blue:   [79, 142, 247],
      purple: [167, 139, 250],
      amber:  [245, 158, 11],
      green:  [52, 211, 153],
      pink:   [244, 114, 182],
      red:    [248, 113, 113],
      teal:   [45, 212, 191],
      slate:  [148, 163, 184],
    };

    const BG_RGB: Record<string, [number, number, number]> = {
      blue:   [0, 16, 32],
      purple: [16, 0, 32],
      amber:  [30, 21, 0],
      green:  [0, 26, 16],
      pink:   [32, 0, 24],
      red:    [32, 0, 8],
      teal:   [0, 24, 32],
      slate:  [15, 21, 32],
    };

    for (const note of notes) {
      const titleLines = doc.splitTextToSize(note.title || 'Note', colW - 10);
      const contentLines = doc.splitTextToSize(note.content || '', colW - 10);
      const maxContent = Math.min(contentLines.length, 20);
      const boxH = 8 + titleLines.length * 6 + 3 + maxContent * 5 + 5;

      if (y + boxH > 280) {
        doc.addPage();
        doc.setFillColor(7, 9, 26);
        doc.rect(0, 0, 210, 297, 'F');
        y = 20;
      }

      const [br, bg, bb] = BG_RGB[note.color] || BG_RGB.blue;
      const [cr, cg, cb] = COLOR_RGB[note.color] || COLOR_RGB.blue;

      // Note box background
      doc.setFillColor(br, bg, bb);
      doc.roundedRect(margin, y, colW, boxH, 3, 3, 'F');

      // Accent border
      doc.setDrawColor(cr, cg, cb);
      doc.setLineWidth(0.6);
      doc.roundedRect(margin, y, colW, boxH, 3, 3, 'S');

      // Title
      doc.setFontSize(12);
      doc.setTextColor(cr, cg, cb);
      doc.text(titleLines, margin + 5, y + 7);

      // Divider (dimmed)
      const divY = y + 7 + titleLines.length * 6;
      doc.setDrawColor(Math.floor(cr * 0.4), Math.floor(cg * 0.4), Math.floor(cb * 0.4));
      doc.setLineWidth(0.2);
      doc.line(margin + 5, divY, margin + colW - 5, divY);

      // Content
      doc.setFontSize(10);
      doc.setTextColor(200, 210, 230);
      doc.text(contentLines.slice(0, maxContent), margin + 5, divY + 5);

      if (contentLines.length > maxContent) {
        doc.setFontSize(8);
        doc.setTextColor(cr, cg, cb);
        doc.text('(content truncated…)', margin + 5, divY + 5 + maxContent * 5);
      }

      y += boxH + 6;
    }

    doc.save('research-notes.pdf');
  };

  return (
    <div
      ref={canvasRef}
      className="flex-1 h-full overflow-hidden relative canvas-grid"
      style={{
        background: 'radial-gradient(ellipse at 20% 20%, rgba(79,142,247,0.04) 0%, transparent 60%), #07091a',
        cursor: panning ? 'grabbing' : 'default',
      }}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onMouseDown={handleCanvasMouseDown}
    >
      {/* Toolbar */}
      <div
        className="absolute top-4 left-4 z-50 flex items-center gap-2"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl"
          style={{
            background: 'rgba(9,14,32,0.9)',
            border: '1px solid rgba(79,142,247,0.15)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <button
            onClick={createNote}
            disabled={addingNote}
            title="Add note"
            className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-all duration-150 hover:scale-105 active:scale-95"
            style={{
              background: 'linear-gradient(135deg, #4f8ef7, #818cf8)',
              color: '#fff',
              boxShadow: '0 0 12px rgba(79,142,247,0.35)',
            }}
          >
            <Plus size={13} />
            Add Note
          </button>

          <div className="w-px h-5 bg-white/10" />

          <button
            onClick={exportPDF}
            disabled={notes.length === 0}
            title="Export PDF"
            className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-all duration-150 hover:bg-white/5 disabled:opacity-30"
            style={{ color: '#94a3b8' }}
          >
            <Download size={13} />
            Export PDF
          </button>
        </div>

        <button
          onClick={onTogglePanel}
          title={panelOpen ? 'Hide AI panel' : 'Show AI panel'}
          className="flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-150 hover:scale-105"
          style={{
            background: 'rgba(9,14,32,0.9)',
            border: '1px solid rgba(79,142,247,0.15)',
            backdropFilter: 'blur(12px)',
            color: '#64748b',
          }}
        >
          {panelOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
        </button>
      </div>

      {/* Pan hint */}
      {notes.length > 0 && (
        <div
          className="absolute bottom-4 left-4 z-50 flex items-center gap-1.5 text-[10px] pointer-events-none"
          style={{ color: 'rgba(79,142,247,0.3)' }}
        >
          <Move size={10} />
          Drag canvas to pan · Drag note header to move · Double-click to edit
        </div>
      )}

      {/* Note count badge */}
      <div
        className="absolute top-4 right-4 z-50 text-xs px-2.5 py-1 rounded-full"
        style={{
          background: 'rgba(9,14,32,0.8)',
          border: '1px solid rgba(79,142,247,0.12)',
          color: '#475569',
          backdropFilter: 'blur(8px)',
        }}
      >
        {notes.length} note{notes.length !== 1 ? 's' : ''}
      </div>

      {/* Canvas inner */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `translate(${offset.x}px, ${offset.y}px)`,
          willChange: 'transform',
        }}
      >
        {notes.map((note) => (
          <StickyNote
            key={note.id}
            note={note}
            onMouseDown={handleNoteMouseDown}
            onUpdate={onNoteUpdated}
            onDelete={onNoteDeleted}
          />
        ))}
      </div>

      {/* Empty state */}
      {notes.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none gap-4">
          <div
            className="w-20 h-20 rounded-3xl flex items-center justify-center"
            style={{
              background: 'linear-gradient(135deg, rgba(79,142,247,0.1) 0%, rgba(167,139,250,0.07) 100%)',
              border: '1px solid rgba(79,142,247,0.15)',
            }}
          >
            <span className="text-3xl">📌</span>
          </div>
          <div className="text-center">
            <p className="text-slate-400 text-sm font-medium">Your notes board is empty</p>
            <p className="text-slate-600 text-xs mt-1">
              Click "Add Note" or use the AI panel to generate notes from your research
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
