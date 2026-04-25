export interface ResearchFile {
  id: string;
  name: string;
  type: string;
  content: string;
  size: number;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export type NoteColor = 'amber' | 'blue' | 'green' | 'purple' | 'pink' | 'red' | 'teal' | 'slate';

export interface Note {
  id: string;
  title: string;
  content: string;
  color: NoteColor;
  pos_x: number;
  pos_y: number;
  width: number;
  height: number;
  source_file_ids: string[];
  source_text?: string;
  created_at: string;
  updated_at: string;
}
