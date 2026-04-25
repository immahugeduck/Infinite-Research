'use client';

import { useState, useEffect } from 'react';
import FileLibrary from './FileLibrary';
import ChatInterface from './ChatInterface';
import type { ResearchFile } from '@/types';

export default function ResearchView() {
  const [files, setFiles] = useState<ResearchFile[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sessionId, setSessionId] = useState<string | undefined>();

  useEffect(() => {
    fetch('/api/files')
      .then((r) => r.json())
      .then((data) => setFiles(Array.isArray(data) ? data : []))
      .catch(console.error);
  }, []);

  const handleFileUploaded = (file: ResearchFile) => {
    setFiles((prev) => [file, ...prev]);
  };

  const handleFileDeleted = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setSelectedIds((prev) => prev.filter((sid) => sid !== id));
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="flex flex-1 h-full overflow-hidden">
      <FileLibrary
        files={files}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onFileDeleted={handleFileDeleted}
        onFileUploaded={handleFileUploaded}
      />
      <ChatInterface
        selectedFileIds={selectedIds}
        selectedFiles={files.filter((f) => selectedIds.includes(f.id))}
        sessionId={sessionId}
        onSessionChange={setSessionId}
      />
    </div>
  );
}
