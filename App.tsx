
import React, { useState } from 'react';
import { AppProvider, useAppContext } from './contexts/AppContext';
import { SettingsModal } from './components/SettingsModal';
import { Dashboard } from './components/Dashboard';
import { ProjectEditor } from './components/ProjectEditor';
import { I18N } from './constants';

const Header: React.FC<{ onSettingsClick: () => void }> = ({ onSettingsClick }) => {
  const { language } = useAppContext();
  const T = I18N[language];

  return (
    <header className="bg-white dark:bg-slate-800 shadow-md p-4 flex justify-between items-center sticky top-0 z-10 border-b dark:border-slate-700">
      <div className="flex items-center gap-3">
        <span className="material-symbols-outlined text-3xl text-blue-500">podcasts</span>
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">{T.appName}</h1>
      </div>
      <button onClick={onSettingsClick} className="p-2 rounded-full hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors">
        <span className="material-symbols-outlined text-gray-600 dark:text-slate-300">settings</span>
      </button>
    </header>
  );
};


const AppContent: React.FC = () => {
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

    return (
        <div className="bg-gray-100 dark:bg-slate-900 text-gray-900 dark:text-white min-h-screen font-sans flex flex-col">
            <Header onSettingsClick={() => setIsSettingsOpen(true)} />
            <main className="flex-grow">
                {activeProjectId ? (
                    <ProjectEditor projectId={activeProjectId} onBack={() => setActiveProjectId(null)} />
                ) : (
                    <Dashboard onSelectProject={setActiveProjectId} />
                )}
            </main>
            <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
        </div>
    );
};


function App() {
  return (
    <AppProvider>
        <AppContent />
    </AppProvider>
  );
}

export default App;