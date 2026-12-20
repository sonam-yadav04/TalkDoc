import { useEffect, useRef, useState } from 'react';
import Sidebar from './components/Sidebar.jsx';
import TopBar from './components/TopBar.jsx';
import DocumentViewer from './components/DocumentViewer.jsx';
import ChatPanel from './components/ChatPanel.jsx';
import AuthPage from './components/AuthPage.jsx';
import { AlertCircleIcon, XIcon } from './components/Icons.jsx';
import {
  ApiError,
  askQuestion,
  checkHealth,
  deleteDocument,
  deleteWorkspace,
  listDocuments,
  uploadDocuments,
} from './services/api.js';

const THEME_STORAGE_KEY = 'talkdoc-theme';
const WORKSPACE_STORAGE_KEY = 'talkdoc-workspace';
const AUTH_USER_STORAGE_KEY = 'talkdoc-auth-user';
const GUEST_STORAGE_KEY = 'talkdoc-guest';
const MAX_FILES = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

function getAuthModeFromPath() {
  const path = window.location.pathname.toLowerCase();
  if (path === '/login') return 'login';
  if (path === '/signup') return 'signup';
  return null;
}

function getInitialAuthUser() {
  try {
    const raw = localStorage.getItem(AUTH_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.email && parsed?.name) return parsed;
  } catch {
    // Ignore malformed localStorage data.
  }
  return null;
}

function getInitialTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') {
    return saved;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getInitialWorkspace() {
  try {
    const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.workspaceId && parsed?.token) {
      return { workspaceId: parsed.workspaceId, token: parsed.token };
    }
  } catch {
    // Ignore malformed localStorage data.
  }
  return null;
}

function formatTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [authUser, setAuthUser] = useState(getInitialAuthUser);
  const [isGuest, setIsGuest] = useState(
    () => sessionStorage.getItem(GUEST_STORAGE_KEY) === '1'
  );
  const [authView, setAuthView] = useState(() => {
    const fromPath = getAuthModeFromPath();
    if (fromPath) return fromPath;
    const hasSession =
      Boolean(getInitialAuthUser()) || sessionStorage.getItem(GUEST_STORAGE_KEY) === '1';
    return hasSession ? null : 'login';
  });
  const [workspace, setWorkspace] = useState(getInitialWorkspace);
  const [documents, setDocuments] = useState([]);
  const [activeDocId, setActiveDocId] = useState(null);
  const [targetPage, setTargetPage] = useState(1);
  const [previewUrls, setPreviewUrls] = useState({});
  const [messages, setMessages] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [draftMessage, setDraftMessage] = useState('');
  const [healthStatus, setHealthStatus] = useState('checking');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isViewerOpen, setIsViewerOpen] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const fileInputRef = useRef(null);
  const previewUrlsRef = useRef({});

  useEffect(() => {
    previewUrlsRef.current = previewUrls;
  }, [previewUrls]);

  useEffect(() => {
    return () => {
      for (const url of Object.values(previewUrlsRef.current)) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  useEffect(() => {
    if (workspace) {
      localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
    } else {
      localStorage.removeItem(WORKSPACE_STORAGE_KEY);
    }
  }, [workspace]);

  const resetLocalSession = (notice = '') => {
    for (const url of Object.values(previewUrlsRef.current)) {
      URL.revokeObjectURL(url);
    }
    setPreviewUrls({});
    setWorkspace(null);
    setDocuments([]);
    setActiveDocId(null);
    setTargetPage(1);
    setMessages([]);
    if (notice) {
      setErrorBanner(notice);
    }
  };

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        await checkHealth();
        if (active) setHealthStatus('online');
      } catch {
        if (active) setHealthStatus('offline');
      }

      const initialWorkspace = getInitialWorkspace();
      if (!initialWorkspace) return;

      try {
        const res = await listDocuments(initialWorkspace);
        if (!active) return;
        const docs = Array.isArray(res?.documents) ? res.documents : [];
        setDocuments(docs);
        setActiveDocId(docs[0]?.id ?? null);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          localStorage.removeItem(WORKSPACE_STORAGE_KEY);
          setWorkspace(null);
          setDocuments([]);
          setErrorBanner('Your previous workspace expired. Upload a PDF to start a new session.');
        }
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const fromPath = getAuthModeFromPath();
      setAuthView(fromPath);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateAuth = (nextView) => {
    setAuthView(nextView);
    const nextPath = nextView ? `/${nextView}` : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  };

  const handleAuthSuccess = (user) => {
    localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user));
    sessionStorage.removeItem(GUEST_STORAGE_KEY);
    setAuthUser(user);
    setIsGuest(false);
    navigateAuth(null);
  };

  const handleContinueGuest = () => {
    sessionStorage.setItem(GUEST_STORAGE_KEY, '1');
    setIsGuest(true);
    navigateAuth(null);
  };

  const handleLogout = () => {
    localStorage.removeItem(AUTH_USER_STORAGE_KEY);
    sessionStorage.removeItem(GUEST_STORAGE_KEY);
    setAuthUser(null);
    setIsGuest(false);
    navigateAuth('login');
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  if (authView === 'login' || authView === 'signup' || (!authUser && !isGuest)) {
    return (
      <AuthPage
        mode={authView === 'signup' ? 'signup' : 'login'}
        onSwitchMode={(nextMode) => navigateAuth(nextMode)}
        onAuthSuccess={handleAuthSuccess}
        onContinueGuest={handleContinueGuest}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFilesSelected = async (incomingFiles) => {
    const files = Array.from(incomingFiles || []);
    if (files.length === 0) return;

    setErrorBanner('');

    if (documents.length + files.length > MAX_FILES) {
      setErrorBanner(
        `You can keep at most ${MAX_FILES} PDFs in a workspace. Delete one to upload another.`
      );
      return;
    }

    for (const file of files) {
      const looksLikePdf =
        file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      if (!looksLikePdf) {
        setErrorBanner('Only PDF files are allowed.');
        return;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setErrorBanner(`"${file.name}" exceeds the 10 MB per-file limit.`);
        return;
      }
    }

    setIsUploading(true);
    try {
      const prevIds = new Set(documents.map((doc) => doc.id));
      const res = await uploadDocuments(files, workspace);

      if (res?.workspaceId && res?.token) {
        setWorkspace({ workspaceId: res.workspaceId, token: res.token });
      }

      const nextDocs = Array.isArray(res?.documents) ? res.documents : [];
      const newDocs = nextDocs.filter((doc) => !prevIds.has(doc.id));

      if (newDocs.length > 0) {
        const addedPreviews = {};
        newDocs.forEach((doc, index) => {
          const sourceFile = files[index];
          if (sourceFile) {
            addedPreviews[doc.id] = URL.createObjectURL(sourceFile);
          }
        });
        setPreviewUrls((prev) => ({ ...prev, ...addedPreviews }));
        setActiveDocId(newDocs[0].id);
        setTargetPage(1);
        setIsViewerOpen(true);
      }

      setDocuments(nextDocs);
      setHealthStatus('online');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        resetLocalSession(err.message);
      } else {
        setErrorBanner(err?.message || 'Failed to upload PDF.');
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDoc = async (docId) => {
    if (!workspace) return;
    setErrorBanner('');

    try {
      const res = await deleteDocument(docId, workspace);
      const nextDocs = Array.isArray(res?.documents) ? res.documents : [];

      if (previewUrlsRef.current[docId]) {
        URL.revokeObjectURL(previewUrlsRef.current[docId]);
      }
      setPreviewUrls((prev) => {
        const copy = { ...prev };
        delete copy[docId];
        return copy;
      });
      setDocuments(nextDocs);
      if (activeDocId === docId) {
        setActiveDocId(nextDocs[0]?.id ?? null);
        setTargetPage(1);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        resetLocalSession(err.message);
      } else {
        setErrorBanner(err?.message || 'Could not delete document.');
      }
    }
  };

  const handleClearWorkspace = async () => {
    if (!workspace) return;
    setErrorBanner('');
    try {
      await deleteWorkspace(workspace);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) {
        setErrorBanner(err?.message || 'Could not clear workspace.');
        return;
      }
    }
    resetLocalSession();
  };

  const handleSendMessage = async (question, { appendUserMessage = true } = {}) => {
    if (!workspace || documents.length === 0) {
      setErrorBanner('Upload at least one PDF before asking a question.');
      return;
    }

    setErrorBanner('');
    if (appendUserMessage) {
      setDraftMessage('');
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'user',
          text: question,
          timestamp: formatTime(),
        },
      ]);
    }

    setIsSending(true);
    try {
      const res = await askQuestion(question, workspace);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          text: res?.answer || "I couldn't find that in your documents.",
          sources: Array.isArray(res?.sources) ? res.sources : [],
          timestamp: formatTime(),
        },
      ]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        resetLocalSession(err.message);
      } else {
        const message = err?.message || 'Could not get an answer right now.';
        setErrorBanner(message);
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: 'assistant',
            text: message,
            isError: true,
            timestamp: formatTime(),
          },
        ]);
      }
    } finally {
      setIsSending(false);
    }
  };

  const userHistory = messages
    .filter((m) => m.role === 'user')
    .map((m) => ({ id: m.id, text: m.text }))
    .reverse();

  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user');
  const activeDoc = documents.find((doc) => doc.id === activeDocId) ?? null;

  const handleRegenerate = () => {
    if (lastUserMessage) {
      handleSendMessage(lastUserMessage.text, { appendUserMessage: false });
    }
  };

  const handleSelectSource = (source) => {
    const match = documents.find((doc) => doc.filename === source.filename);
    if (match) {
      setActiveDocId(match.id);
      setTargetPage(source.page || 1);
      setIsViewerOpen(true);
    }
  };

  return (
    <div className="app-shell">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />

      <Sidebar
        isOpen={isSidebarOpen}
        onCollapse={() => setIsSidebarOpen(false)}
        onNewDocument={handleTriggerUpload}
        isUploading={isUploading}
        documents={documents}
        activeDocId={activeDocId}
        onSelectDoc={(id) => {
          setActiveDocId(id);
          setTargetPage(1);
          setIsViewerOpen(true);
        }}
        onDeleteDoc={handleDeleteDoc}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        historyItems={userHistory}
        onSelectHistory={(text) => setDraftMessage(text)}
      />

      <div className="main-area">
        <TopBar
          isSidebarOpen={isSidebarOpen}
          onExpandSidebar={() => setIsSidebarOpen(true)}
          activeDoc={activeDoc}
          healthStatus={healthStatus}
          hasWorkspace={Boolean(workspace)}
          onClearWorkspace={handleClearWorkspace}
          authUser={authUser}
          onOpenAuth={(mode) => navigateAuth(mode)}
          onLogout={handleLogout}
          theme={theme}
          onToggleTheme={handleToggleTheme}
        />

        {errorBanner && (
          <div className="error-banner" role="alert">
            <div className="error-banner-left">
              <AlertCircleIcon />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              className="error-dismiss-btn"
              onClick={() => setErrorBanner('')}
              aria-label="Dismiss error"
            >
              <XIcon />
            </button>
          </div>
        )}

        <main className="workspace">
          <DocumentViewer
            isOpen={isViewerOpen}
            onCollapse={() => setIsViewerOpen(false)}
            activeDoc={activeDoc}
            previewUrl={activeDoc ? previewUrls[activeDoc.id] : null}
            targetPage={targetPage}
            onChangePage={setTargetPage}
            isUploading={isUploading}
            onTriggerUpload={handleTriggerUpload}
            onDropFiles={handleFilesSelected}
          />

          <ChatPanel
            isViewerOpen={isViewerOpen}
            onExpandViewer={() => setIsViewerOpen(true)}
            hasDocuments={documents.length > 0}
            messages={messages}
            isSending={isSending}
            isUploading={isUploading}
            draftMessage={draftMessage}
            onDraftChange={setDraftMessage}
            onSendMessage={(q) => handleSendMessage(q)}
            onRegenerate={handleRegenerate}
            canRegenerate={Boolean(lastUserMessage) && documents.length > 0}
            onAttachClick={handleTriggerUpload}
            onSelectSource={handleSelectSource}
          />
        </main>
      </div>
    </div>
  );
}
