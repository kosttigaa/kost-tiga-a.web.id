import { useEffect, useId } from 'react';
import { X } from 'lucide-react';

export default function Modal({ title, children, onClose, maxWidth = 'max-w-lg' }) {
  const titleId = useId();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`bg-white rounded-2xl shadow-xl w-full ${maxWidth} overflow-hidden max-h-[94dvh] sm:max-h-[90dvh] flex flex-col`}
      >
        <div className="p-4 sm:p-5 border-b border-slate-100 flex justify-between items-center gap-2 shrink-0">
          <h3 id={titleId} className="font-bold text-base sm:text-lg text-slate-900 min-w-0">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="text-slate-400 hover:text-slate-600 cursor-pointer p-1.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors shrink-0"
          >
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto min-h-0 flex-1">
          {children}
        </div>
      </div>
    </div>
  );
}
