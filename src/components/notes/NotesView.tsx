'use client';

import { useState, useEffect } from 'react';
import NotesCanvas from './NotesCanvas';
import AIAssistPanel from './AIAssistPanel';
import type { Note, ResearchFile } from '@/types';

export default function NotesView() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [files, setFiles] = useState<ResearchFile[]>([]);
  const [panelOpen, setPanelOpen] = useState(true);

  useEffect(() => {
    fetch('/api/notes').then((r) => r.json()).then((d) => setNotes(Array.isArray(d) ? d : []));
    fetch('/api/files').then((r) => r.json()).then((d) => setFiles(Array.isArray(d) ? d : []));
  }, []);

  const addNote = (note: Note) => setNotes((prev) => [...prev, note]);

  const updateNote = (id: string, changes: Partial<Note>) =>
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...changes } : n)));

  const deleteNote = (id: string) =>
    setNotes((prev) => prev.filter((n) => n.id !== id));

  return (
    <div className="flex flex-1 h-full overflow-hidden">
      <NotesCanvas
        notes={notes}
        onNoteUpdated={updateNote}
        onNoteDeleted={deleteNote}
        onAddNote={addNote}
        panelOpen={panelOpen}
        onTogglePanel={() => setPanelOpen((p) => !p)}
      />
      {panelOpen && (
        <AIAssistPanel
          files={files}
          onNoteCreated={addNote}
          existingNoteCount={notes.length}
        />
      )}
    </div>
  );
}
