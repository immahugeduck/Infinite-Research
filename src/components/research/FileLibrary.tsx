'use client';

import { useState, useRef } from 'react';
import { FileText, FileUp, Trash2, CheckSquare, Square, Loader2, X } from 'lucide-react';
import type { ResearchFile } from '@/types';

interface Props {
  files: ResearchFile[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onFileDeleted: (id: string) => void;
  onFileUploaded: (file: ResearchFile) => void;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function FileLibrary({ files, selectedIds, onToggleSelect, onFileDeleted, onFileUploaded }: Props) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/files', { method: 'POST', body: fd });
      if (!res.ok) throw new Error('Upload failed');
      const data = await res.json();
      onFileUploaded(data);
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) upload(file);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await fetch(`/api/files/${id}`, { method: 'DELETE' });
      onFileDeleted(id);
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="flex flex-col w-72 shrink-0 h-full"
      style={{ background: '#090e20', borderRight: '1px solid rgba(79,142,247,0.1)' }}
    >
      {/* Header */}
      <div className="px-4 pt-5 pb-4 border-b border-white/5">
        <h2 className="text-sm font-semibold text-slate-300 tracking-wide uppercase">
          File Library
        </h2>
        <p className="text-xs text-slate-600 mt-0.5">
          {files.length} document{files.length !== 1 ? 's' : ''}
          {selectedIds.length > 0 && (
            <span className="text-cobalt-400 ml-2">· {selectedIds.length} in context</span>
          )}
        </p>
      </div>

      {/* Drop zone / upload */}
      <div className="px-3 py-3 border-b border-white/5">
        <div
          onClick={() => !uploading && inputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          className="flex flex-col items-center justify-center gap-2 rounded-xl py-4 cursor-pointer transition-all duration-200"
          style={{
            border: `1.5px dashed ${dragOver ? '#4f8ef7' : 'rgba(79,142,247,0.2)'}`,
            background: dragOver ? 'rgba(79,142,247,0.06)' : 'rgba(79,142,247,0.02)',
          }}
        >
          {uploading ? (
            <Loader2 size={20} className="text-cobalt-400 animate-spin" />
          ) : (
            <FileUp size={20} style={{ color: dragOver ? '#4f8ef7' : '#374460' }} />
          )}
          <span className="text-xs text-slate-500">
            {uploading ? 'Uploading…' : 'Drop PDF or TXT · click to browse'}
          </span>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.txt,.md"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }}
        />
      </div>

      {/* File list */}
      <div className="flex-1 overflow-y-auto py-2">
        {files.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 px-4 text-center">
            <FileText size={32} className="text-slate-700" />
            <p className="text-xs text-slate-600">
              Upload research papers or documents to begin
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-0.5 px-2">
            {files.map((file) => {
              const selected = selectedIds.includes(file.id);
              return (
                <li
                  key={file.id}
                  onClick={() => onToggleSelect(file.id)}
                  className="flex items-start gap-2.5 px-2.5 py-2.5 rounded-lg cursor-pointer group transition-all duration-150"
                  style={{
                    background: selected
                      ? 'linear-gradient(135deg, rgba(79,142,247,0.14) 0%, rgba(167,139,250,0.08) 100%)'
                      : 'transparent',
                    border: `1px solid ${selected ? 'rgba(79,142,247,0.22)' : 'transparent'}`,
                  }}
                >
                  {/* Checkbox */}
                  <div className="mt-0.5 shrink-0">
                    {selected ? (
                      <CheckSquare size={14} style={{ color: '#4f8ef7' }} />
                    ) : (
                      <Square size={14} className="text-slate-700 group-hover:text-slate-500 transition-colors" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-xs font-medium truncate leading-snug"
                      style={{ color: selected ? '#93c5fd' : '#94a3b8' }}
                    >
                      {file.name}
                    </p>
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      {formatSize(file.size)} · {formatDate(file.created_at)}
                    </p>
                  </div>

                  {/* Delete */}
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(file.id); }}
                    className="opacity-0 group-hover:opacity-100 transition-opacity duration-150 shrink-0 mt-0.5 p-0.5 rounded hover:bg-red-500/10"
                  >
                    {deletingId === file.id ? (
                      <Loader2 size={12} className="text-red-400 animate-spin" />
                    ) : (
                      <X size={12} className="text-slate-600 hover:text-red-400 transition-colors" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Context indicator */}
      {selectedIds.length > 0 && (
        <div
          className="px-3 py-3 border-t border-white/5"
          style={{ background: 'rgba(79,142,247,0.05)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-cobalt-400 font-medium">
              {selectedIds.length} file{selectedIds.length !== 1 ? 's' : ''} in context
            </span>
            <button
              onClick={() => selectedIds.forEach(onToggleSelect)}
              className="text-[10px] text-slate-600 hover:text-slate-400 transition-colors"
            >
              Clear
            </button>
          </div>
          <div className="mt-1.5 flex items-center gap-1">
            <div className="h-1 rounded-full flex-1 overflow-hidden bg-white/5">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, (selectedIds.length / Math.max(files.length, 1)) * 100)}%`,
                  background: 'linear-gradient(90deg, #4f8ef7, #a78bfa)',
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
