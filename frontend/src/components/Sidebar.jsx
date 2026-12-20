import {
  ChevronsLeftIcon,
  FilePlusIcon,
  FileTextIcon,
  MessageSquareIcon,
  SearchIcon,
  TalkDocLogoIcon,
  TrashIcon,
} from './Icons.jsx';

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Sidebar({
  isOpen,
  onCollapse,
  onNewDocument,
  isUploading,
  documents,
  activeDocId,
  onSelectDoc,
  onDeleteDoc,
  searchQuery,
  onSearchChange,
  historyItems,
  onSelectHistory,
}) {
  if (!isOpen) return null;

  const query = searchQuery.trim().toLowerCase();
  const filteredDocs = query
    ? documents.filter((doc) => doc.filename.toLowerCase().includes(query))
    : documents;

  const filteredHistory = query
    ? historyItems.filter((item) => item.text.toLowerCase().includes(query))
    : historyItems;

  return (
    <aside className="sidebar" aria-label="TalkDoc Navigation">
      <div className="sidebar-header">
        <div className="brand">
          <TalkDocLogoIcon size={26} />
          <span className="brand-name">TalkDoc</span>
        </div>
        <button
          type="button"
          className="sidebar-icon-btn"
          onClick={onCollapse}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
        >
          <ChevronsLeftIcon />
        </button>
      </div>

      <button
        type="button"
        className="new-doc-btn"
        onClick={onNewDocument}
        disabled={isUploading || documents.length >= 5}
        title={
          documents.length >= 5
            ? 'Maximum of 5 PDFs reached. Delete one to upload another.'
            : 'Upload PDF documents'
        }
      >
        <FilePlusIcon size={16} />
        <span>{isUploading ? 'Uploading...' : 'New Document'}</span>
      </button>

      <div className="sidebar-search">
        <span className="sidebar-search-icon">
          <SearchIcon />
        </span>
        <input
          type="search"
          className="sidebar-search-input"
          placeholder="Search"
          aria-label="Search documents and history"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      {documents.length === 0 ? (
        <div className="active-doc-slot" aria-label="Active document">
          <div className="active-doc-badge">
            <FileTextIcon size={16} />
          </div>
          <div className="active-doc-meta">
            <span className="active-doc-title">No active document</span>
            <span className="active-doc-sub">Upload a PDF to get started</span>
          </div>
        </div>
      ) : (
        <>
          <div className="doc-section-label">
            <span>Documents</span>
            <span>{documents.length} / 5</span>
          </div>
          <div className="doc-list" role="list" aria-label="Uploaded documents">
            {filteredDocs.map((doc) => {
              const isActive = doc.id === activeDocId;
              return (
                <div
                  key={doc.id}
                  role="listitem"
                  className={`doc-item${isActive ? ' active' : ''}`}
                >
                  <button
                    type="button"
                    className="doc-item-btn"
                    onClick={() => onSelectDoc(doc.id)}
                  >
                    <div className="active-doc-badge">
                      <FileTextIcon size={15} />
                    </div>
                    <div className="active-doc-meta">
                      <span className="active-doc-title" title={doc.filename}>
                        {doc.filename}
                      </span>
                      <span className="active-doc-sub">
                        {doc.totalPages} {doc.totalPages === 1 ? 'page' : 'pages'} ·{' '}
                        {formatBytes(doc.size)}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="doc-delete-btn"
                    onClick={() => onDeleteDoc(doc.id)}
                    aria-label={`Delete ${doc.filename}`}
                    title={`Delete ${doc.filename}`}
                  >
                    <TrashIcon />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      <section className="history-section" aria-label="Search History">
        <h2 className="history-heading">Search History</h2>
        {filteredHistory.length === 0 ? (
          <div className="history-empty">
            <MessageSquareIcon size={20} />
            <p>{query ? 'No matching history' : 'No search history'}</p>
            <span>
              {query
                ? 'Try a different search term.'
                : 'Your document questions will appear here.'}
            </span>
          </div>
        ) : (
          <div className="history-list" role="list">
            {filteredHistory.map((item) => (
              <button
                key={item.id}
                type="button"
                className="history-item"
                onClick={() => onSelectHistory(item.text)}
                title={item.text}
              >
                <MessageSquareIcon size={14} />
                <span>{item.text}</span>
              </button>
            ))}
          </div>
        )}
      </section>
    </aside>
  );
}
