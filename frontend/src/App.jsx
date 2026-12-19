import { useEffect, useState } from 'react';
import Sidebar from './components/Sidebar.jsx';
import TopBar from './components/TopBar.jsx';
import DocumentViewer from './components/DocumentViewer.jsx';
import ChatPanel from './components/ChatPanel.jsx';

const THEME_STORAGE_KEY = 'talkdoc-theme';

function getInitialTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') {
    return saved;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isViewerOpen, setIsViewerOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [draftMessage, setDraftMessage] = useState('');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  return (
    <div className="app-shell">
      <Sidebar
        isOpen={isSidebarOpen}
        onCollapse={() => setIsSidebarOpen(false)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <div className="main-area">
        <TopBar
          isSidebarOpen={isSidebarOpen}
          onExpandSidebar={() => setIsSidebarOpen(true)}
          theme={theme}
          onToggleTheme={handleToggleTheme}
        />

        <main className="workspace">
          <DocumentViewer
            isOpen={isViewerOpen}
            onCollapse={() => setIsViewerOpen(false)}
          />

          <ChatPanel
            isViewerOpen={isViewerOpen}
            onExpandViewer={() => setIsViewerOpen(true)}
            draftMessage={draftMessage}
            onDraftChange={setDraftMessage}
          />
        </main>
      </div>
    </div>
  );
}
