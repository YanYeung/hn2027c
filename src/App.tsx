import { useCallback, useEffect, useState } from 'react';
import { getKitById } from './kits';
import { AssemblyWorkbench } from './components/AssemblyWorkbench';
import { HelpModal } from './components/HelpModal';
import { HomePage } from './components/HomePage';
import { TopBar } from './components/TopBar';

function readKitIdFromHash(): string | null {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (!hash || hash === 'catalog') return null;
  return getKitById(hash) ? hash : null;
}

export default function App() {
  const [activeKitId, setActiveKitId] = useState<string | null>(() =>
    readKitIdFromHash()
  );
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const onHashChange = () => {
      setActiveKitId(readKitIdFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleSelectHome = useCallback(() => {
    setActiveKitId(null);
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectKit = useCallback((kitId: string) => {
    if (!getKitById(kitId)) return;
    setActiveKitId(kitId);
    window.history.replaceState(null, '', `#${kitId}`);
    window.scrollTo({ top: 0 });
  }, []);

  const activeKit = activeKitId ? getKitById(activeKitId) ?? null : null;

  return (
    <div className="min-h-screen bg-paper text-ink">
      <TopBar
        activeKitId={activeKit?.id ?? null}
        onSelectHome={handleSelectHome}
        onSelectKit={handleSelectKit}
        onOpenHelp={() => setHelpOpen(true)}
      />

      {activeKit ? (
        <AssemblyWorkbench kit={activeKit} onBackHome={handleSelectHome} />
      ) : (
        <HomePage onSelectKit={handleSelectKit} />
      )}

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
