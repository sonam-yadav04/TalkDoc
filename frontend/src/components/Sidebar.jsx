import {
  ChevronsLeftIcon,
  FilePlusIcon,
  FileTextIcon,
  MessageSquareIcon,
  SearchIcon,
  TalkDocLogoIcon,
} from './Icons.jsx';

export default function Sidebar({ isOpen, onCollapse, searchQuery, onSearchChange }) {
  if (!isOpen) return null;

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

      <button type="button" className="new-doc-btn">
        <FilePlusIcon size={16} />
        <span>New Document</span>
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

      <div className="active-doc-slot" aria-label="Active document">
        <div className="active-doc-badge">
          <FileTextIcon size={16} />
        </div>
        <div className="active-doc-meta">
          <span className="active-doc-title">No active document</span>
          <span className="active-doc-sub">Upload a file to get started</span>
        </div>
      </div>

      <section className="history-section" aria-label="Search History">
        <h2 className="history-heading">Search History</h2>
        <div className="history-empty">
          <MessageSquareIcon size={20} />
          <p>No search history</p>
          <span>Your document questions and sessions will appear here.</span>
        </div>
      </section>
    </aside>
  );
}
