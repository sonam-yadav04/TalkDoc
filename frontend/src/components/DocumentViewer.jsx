import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  FileTextIcon,
  MinusIcon,
  PlusIcon,
} from './Icons.jsx';

export default function DocumentViewer({ isOpen, onCollapse }) {
  if (!isOpen) return null;

  return (
    <section className="viewer-pane" aria-label="Document viewer">
      <div className="pane-subheader">
        <span>No document loaded</span>
        <button
          type="button"
          className="pane-collapse-btn"
          onClick={onCollapse}
          aria-label="Collapse document viewer"
          title="Collapse document viewer"
        >
          <ChevronsLeftIcon />
        </button>
      </div>

      <div className="viewer-canvas">
        <div className="viewer-empty-paper">
          <div className="empty-icon-circle">
            <FileTextIcon size={24} />
          </div>
          <h3>Document Viewer</h3>
          <p>
            No file is open yet. Upload a document using New Document to inspect pages here.
          </p>
        </div>
      </div>

      <div className="viewer-toolbar-wrap">
        <div className="viewer-floating-pill" role="toolbar" aria-label="Document controls">
          <button type="button" className="toolbar-btn" disabled aria-label="Zoom out">
            <MinusIcon />
          </button>
          <span className="toolbar-readout">100%</span>
          <button type="button" className="toolbar-btn" disabled aria-label="Zoom in">
            <PlusIcon />
          </button>

          <span className="toolbar-divider" aria-hidden="true" />

          <button type="button" className="toolbar-btn" disabled aria-label="Previous page">
            <ChevronLeftIcon />
          </button>
          <span className="toolbar-readout">0 / 0</span>
          <button type="button" className="toolbar-btn" disabled aria-label="Next page">
            <ChevronRightIcon />
          </button>
        </div>
      </div>
    </section>
  );
}
