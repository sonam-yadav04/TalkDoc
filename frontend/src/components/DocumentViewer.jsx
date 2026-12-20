import { useState } from 'react';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  FileTextIcon,
  MinusIcon,
  PlusIcon,
  ShieldCheckIcon,
  UploadCloudIcon,
} from './Icons.jsx';

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DocumentViewer({
  isOpen,
  onCollapse,
  activeDoc,
  previewUrl,
  targetPage,
  onChangePage,
  isUploading,
  onTriggerUpload,
  onDropFiles,
}) {
  const [isDragging, setIsDragging] = useState(false);

  if (!isOpen) return null;

  const totalPages = activeDoc?.totalPages || 0;
  const currentPage = totalPages > 0 ? Math.min(Math.max(targetPage || 1, 1), totalPages) : 0;

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer?.files || []);
    if (dropped.length > 0) {
      onDropFiles(dropped);
    }
  };

  const redactionEntries = activeDoc?.redactions
    ? Object.entries(activeDoc.redactions)
    : [];

  return (
    <section
      className="viewer-pane"
      aria-label="Document viewer"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="pane-subheader">
        <span>{activeDoc ? activeDoc.filename : 'No document loaded'}</span>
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
        {!activeDoc ? (
          <div className={`viewer-empty-paper${isDragging ? ' drag-active' : ''}`}>
            <div className="empty-icon-circle">
              <UploadCloudIcon size={24} />
            </div>
            <h3>Document Viewer</h3>
            <p>
              Drop up to 5 PDF files here (max 10 MB each) or click below to upload and index them.
            </p>
            <button
              type="button"
              className="viewer-upload-btn"
              onClick={onTriggerUpload}
              disabled={isUploading}
            >
              {isUploading ? 'Uploading & Indexing...' : 'Upload PDF'}
            </button>
          </div>
        ) : previewUrl ? (
          <div className="viewer-pdf-wrap">
            <iframe
              key={`${activeDoc.id}-${currentPage}`}
              className="viewer-pdf-frame"
              src={`${previewUrl}#page=${currentPage}`}
              title={activeDoc.filename}
            />
          </div>
        ) : (
          <div className="viewer-meta-card">
            <div className="empty-icon-circle">
              <FileTextIcon size={22} />
            </div>
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>{activeDoc.filename}</h3>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
                Indexed in your active workspace and ready for questions.
              </p>
            </div>

            <div className="viewer-meta-grid">
              <div className="viewer-meta-stat">
                <span>Pages</span>
                <strong>{activeDoc.totalPages}</strong>
              </div>
              <div className="viewer-meta-stat">
                <span>File Size</span>
                <strong>{formatBytes(activeDoc.size)}</strong>
              </div>
              <div className="viewer-meta-stat">
                <span>Indexed Chunks</span>
                <strong>{activeDoc.chunkCount}</strong>
              </div>
              <div className="viewer-meta-stat">
                <span>PII Redacted</span>
                <strong>
                  {redactionEntries.length > 0
                    ? redactionEntries.map(([k, v]) => `${k}: ${v}`).join(', ')
                    : 'None detected'}
                </strong>
              </div>
            </div>

            <div className="viewer-privacy-note">
              <ShieldCheckIcon size={16} />
              <span>
                Original PDF bytes are wiped from server memory after indexing, so live preview is
                only available in the tab where the file was uploaded.
              </span>
            </div>
          </div>
        )}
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

          <button
            type="button"
            className="toolbar-btn"
            disabled={!previewUrl || currentPage <= 1}
            onClick={() => onChangePage(currentPage - 1)}
            aria-label="Previous page"
          >
            <ChevronLeftIcon />
          </button>
          <span className="toolbar-readout">
            {totalPages > 0 ? `${currentPage} / ${totalPages}` : '0 / 0'}
          </span>
          <button
            type="button"
            className="toolbar-btn"
            disabled={!previewUrl || currentPage >= totalPages}
            onClick={() => onChangePage(currentPage + 1)}
            aria-label="Next page"
          >
            <ChevronRightIcon />
          </button>
        </div>
      </div>
    </section>
  );
}
