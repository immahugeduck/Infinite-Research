import Sidebar from '@/components/Sidebar';
import ResearchView from '@/components/research/ResearchView';

export default function ResearchPage() {
  return (
    <div className="flex h-full w-full">
      <Sidebar />
      <ResearchView />
    </div>
  );
}
