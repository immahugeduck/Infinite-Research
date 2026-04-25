import Sidebar from '@/components/Sidebar';
import NotesView from '@/components/notes/NotesView';

export default function NotesPage() {
  return (
    <div className="flex h-full w-full">
      <Sidebar />
      <NotesView />
    </div>
  );
}
