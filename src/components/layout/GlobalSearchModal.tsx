import React, { useEffect, useState } from 'react';
import { Search, X, ArrowRight, Loader2 } from 'lucide-react';
import { performGlobalSearch, SearchResultItem } from '../../services/searchService';
import { AppPageId } from '../../types/database';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectResult: (page: AppPageId, entityId?: string) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  onSelectResult,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await performGlobalSearch(query);
        setResults(res);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  if (!open) return null;

  const grouped = results.reduce<Record<string, SearchResultItem[]>>((acc, item) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push(item);
    return acc;
  }, {});

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-dc-text/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl rounded-xl border border-dc-border shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-dc-border">
          <Search className="w-4 h-4 text-dc-text-muted shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari menu, booking, klien, tim, wilayah, layanan, dokumen, caption, catatan..."
            className="w-full text-sm text-dc-text placeholder:text-dc-text-muted focus:outline-none"
          />
          {loading && <Loader2 className="w-4 h-4 animate-spin text-dc-blue-strong shrink-0" />}
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 text-dc-text-muted hover:text-dc-text"
              title="Hapus pencarian"
              aria-label="Hapus pencarian"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-dc-surface border border-dc-border rounded text-dc-text-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-3">
          {!query.trim() ? (
            <div className="py-8 text-center text-xs text-dc-text-muted">
              Ketik kata kunci untuk mencari di seluruh database Dampingcare System (Ctrl+K / Cmd+K).
            </div>
          ) : Object.keys(grouped).length === 0 && !loading ? (
            <div className="py-8 text-center">
              <p className="text-sm font-medium text-dc-text">Hasil tidak ditemukan</p>
              <p className="text-xs text-dc-text-muted mt-1">
                Tidak ada data yang cocok dengan kata kunci &ldquo;{query}&rdquo;.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {Object.entries(grouped).map(([category, items]) => (
                <div key={category}>
                  <div className="px-2 mb-1 text-[11px] font-semibold tracking-wide text-dc-text-muted">
                    {category}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          onSelectResult(item.targetPage, item.entityId);
                          onClose();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left hover:bg-dc-pink-light/60 transition-colors group"
                      >
                        <div className="min-w-0 pr-3">
                          <div className="text-sm font-medium text-dc-text truncate">{item.title}</div>
                          <div className="text-xs text-dc-text-muted truncate">{item.subtitle}</div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-dc-text-muted opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
