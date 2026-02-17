import { FC, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PopupPanel } from "./components/PopupPanel";

export const ChatPopup: FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchParams] = useSearchParams();
  const workerAddr = searchParams.get("worker_addr") ?? "";

  return (
    <>
      {/* Floating Action Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-4 right-4 w-14 h-14 bg-gradient-to-br from-[#76B900] to-[#4E8800] text-white rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105 z-[9999] flex items-center justify-center animate-fab-in"
          title="Open AI Assistant"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            <line x1="12" y1="19" x2="12" y2="23"/>
            <line x1="8" y1="23" x2="16" y2="23"/>
          </svg>
        </button>
      )}

      {/* Chat Panel */}
      {isOpen && (
        <PopupPanel
          onClose={() => setIsOpen(false)}
          workerAddr={workerAddr}
        />
      )}
    </>
  );
};
