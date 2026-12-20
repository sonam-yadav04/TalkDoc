import { useEffect, useRef } from 'react';
import {
  ChevronDownIcon,
  ChevronsRightIcon,
  GlobeIcon,
  ImagePlusIcon,
  MicIcon,
  RotateCwIcon,
  SendIcon,
  TalkDocLogoIcon,
} from './Icons.jsx';

export default function ChatPanel({
  isViewerOpen,
  onExpandViewer,
  hasDocuments,
  messages,
  isSending,
  isUploading,
  draftMessage,
  onDraftChange,
  onSendMessage,
  onRegenerate,
  canRegenerate,
  onAttachClick,
  onSelectSource,
}) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = draftMessage.trim();
    if (!trimmed || !hasDocuments || isSending) return;
    onSendMessage(trimmed);
  };

  const hasMessages = messages.length > 0;

  return (
    <section className="chat-pane" aria-label="Chat assistant">
      <div className="chat-subheader">
        <div className="chat-subheader-left">
          {!isViewerOpen && (
            <button
              type="button"
              className="pane-collapse-btn"
              onClick={onExpandViewer}
              aria-label="Show document viewer"
              title="Show document viewer"
            >
              <ChevronsRightIcon />
            </button>
          )}
          <span>Chat Assistant</span>
        </div>
      </div>

      <div className={`chat-messages${hasMessages || isSending ? ' has-messages' : ''}`}>
        {!hasMessages && !isSending ? (
          <div className="chat-empty-state">
            <TalkDocLogoIcon size={36} />
            <h3>Ask TalkDoc</h3>
            <p>
              {hasDocuments
                ? 'Your PDF is indexed. Ask any question to get grounded answers with page citations.'
                : 'No messages yet. Upload a PDF document to start asking questions.'}
            </p>
          </div>
        ) : (
          <div className="chat-messages-list">
            {messages.map((msg) => (
              <div key={msg.id} className={`chat-bubble-row ${msg.role}`}>
                <div className="chat-bubble-wrap">
                  {msg.role === 'assistant' && <TalkDocLogoIcon size={26} />}
                  <div className={`chat-bubble${msg.isError ? ' error' : ''}`}>
                    {msg.text}
                  </div>
                </div>

                {msg.sources && msg.sources.length > 0 && (
                  <div className="chat-sources">
                    {msg.sources.map((src, idx) => (
                      <button
                        key={`${src.filename}-${src.page}-${idx}`}
                        type="button"
                        className="source-chip"
                        onClick={() => onSelectSource(src)}
                        title={`Open ${src.filename} at page ${src.page}`}
                      >
                        {src.filename} · p.{src.page}
                      </button>
                    ))}
                  </div>
                )}

                <span className="chat-timestamp">{msg.timestamp}</span>
              </div>
            ))}

            {isSending && (
              <div className="chat-bubble-row assistant">
                <div className="chat-bubble-wrap">
                  <TalkDocLogoIcon size={26} />
                  <div className="chat-bubble">Searching your documents...</div>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="chat-composer-area">
        <button
          type="button"
          className="regenerate-btn"
          disabled={!canRegenerate || isSending}
          onClick={onRegenerate}
        >
          <RotateCwIcon />
          <span>Regenerate</span>
        </button>

        <form className="composer-row" onSubmit={handleSubmit}>
          <div className="composer-box">
            <button
              type="button"
              className="composer-icon-btn"
              onClick={onAttachClick}
              disabled={isUploading}
              aria-label="Upload PDF"
              title="Upload PDF"
            >
              <ImagePlusIcon />
            </button>

            <input
              type="text"
              className="composer-input"
              placeholder={
                hasDocuments
                  ? 'Ask a question about your documents...'
                  : 'Upload a PDF to start chatting...'
              }
              aria-label="Message input"
              maxLength={1000}
              disabled={!hasDocuments || isSending}
              value={draftMessage}
              onChange={(e) => onDraftChange(e.target.value)}
            />

            <button type="button" className="lang-pill" aria-label="Select language">
              <GlobeIcon />
              <span>English</span>
              <ChevronDownIcon size={13} />
            </button>

            <button
              type="submit"
              className="composer-icon-btn send-btn"
              disabled={!hasDocuments || !draftMessage.trim() || isSending}
              aria-label="Send message"
              title="Send message"
            >
              <SendIcon />
            </button>
          </div>

          <button
            type="button"
            className="mic-btn"
            aria-label="Voice input"
            title="Voice input"
          >
            <MicIcon />
          </button>
        </form>
      </div>
    </section>
  );
}
