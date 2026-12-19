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
  draftMessage,
  onDraftChange,
}) {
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

      <div className="chat-messages">
        <div className="chat-empty-state">
          <TalkDocLogoIcon size={36} />
          <h3>Ask TalkDoc</h3>
          <p>
            No messages yet. Upload a document to start asking questions and getting grounded answers.
          </p>
        </div>
      </div>

      <div className="chat-composer-area">
        <button type="button" className="regenerate-btn" disabled>
          <RotateCwIcon />
          <span>Regenerate</span>
        </button>

        <form
          className="composer-row"
          onSubmit={(e) => {
            e.preventDefault();
          }}
        >
          <div className="composer-box">
            <button
              type="button"
              className="composer-icon-btn"
              aria-label="Attach file"
              title="Attach file"
            >
              <ImagePlusIcon />
            </button>

            <input
              type="text"
              className="composer-input"
              placeholder="Send a message"
              aria-label="Message input"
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
              disabled={!draftMessage.trim()}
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
