import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Plus, Pencil, Trash2, X } from 'lucide-react';

export default function CustomSelect({
  value,
  onChange,
  options = [],
  onAddNew,
  onRenameOption,
  onDeleteOption,
  addNewLabel = 'Tambah Kategori Baru',
  addNewPlaceholder = 'Ketik nama baru...',
  className = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newOptionText, setNewOptionText] = useState('');
  const [renamingOpt, setRenamingOpt] = useState(null);
  const [renameText, setRenameText] = useState('');
  const [deletingOpt, setDeletingOpt] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        setIsAdding(false);
        setNewOptionText('');
        setRenamingOpt(null);
        setRenameText('');
        setDeletingOpt(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSaveNew = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const trimmed = newOptionText.trim();
    if (!trimmed) return;

    if (onAddNew) {
      onAddNew(trimmed);
    }
    onChange(trimmed);
    setNewOptionText('');
    setIsAdding(false);
    setIsOpen(false);
  };

  const handleStartRename = (e, opt) => {
    e.preventDefault();
    e.stopPropagation();
    setIsAdding(false);
    setDeletingOpt(null);
    setRenamingOpt(opt);
    setRenameText(opt);
  };

  const handleStartDelete = (e, opt) => {
    e.preventDefault();
    e.stopPropagation();
    setIsAdding(false);
    setRenamingOpt(null);
    setRenameText('');
    setDeletingOpt(opt);
  };

  const handleConfirmDelete = (e, opt) => {
    e.preventDefault();
    e.stopPropagation();
    if (onDeleteOption) {
      onDeleteOption(opt);
    }
    setDeletingOpt(null);
  };

  const handleCancelDelete = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDeletingOpt(null);
  };

  const handleSaveRename = (e, oldOpt) => {
    e.preventDefault();
    e.stopPropagation();
    const trimmed = renameText.trim();
    if (!trimmed) return;

    if (trimmed !== oldOpt && onRenameOption) {
      onRenameOption(oldOpt, trimmed);
    } else if (trimmed === oldOpt && value === oldOpt) {
      onChange(trimmed);
    }

    setRenamingOpt(null);
    setRenameText('');
  };

  const handleCancelRename = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setRenamingOpt(null);
    setRenameText('');
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => !prev);
          if (isOpen) {
            setIsAdding(false);
            setRenamingOpt(null);
            setDeletingOpt(null);
          }
        }}
        className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-[#FBF8F8] border border-gray-200 hover:border-[#8C0000]/40 rounded-xl font-bold text-[#260000] flex items-center justify-between gap-2 transition cursor-pointer outline-none focus:ring-2 focus:ring-[#8C0000]/25"
      >
        <span className="truncate">{value || 'Pilih kategori'}</span>
        <ChevronDown
          size={16}
          className={`text-[#8C0000] shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          style={{ boxShadow: '0 10px 25px rgba(38, 0, 0, 0.14)' }}
          className="absolute left-0 right-0 mt-1.5 z-50 bg-white border border-gray-200 rounded-2xl py-1.5 max-h-64 overflow-y-auto"
        >
          {options.length === 0 ? (
            <div className="px-3.5 py-2.5 text-xs text-gray-400 font-semibold">
              Belum ada kategori.
            </div>
          ) : (
            options.map((opt) => {
              const isSelected = opt === value;
              const isEditingThis = renamingOpt === opt;
              const isDeletingThis = deletingOpt === opt;

              return (
                <div
                  key={opt}
                  className={`px-3.5 py-2 text-xs sm:text-sm flex items-center justify-between gap-2 transition ${
                    isSelected && !isEditingThis && !isDeletingThis
                      ? 'bg-[#FFE100] text-[#260000] font-extrabold'
                      : isDeletingThis
                        ? 'bg-red-50 text-[#260000] font-semibold'
                        : 'text-[#260000] font-semibold hover:bg-[#FBF8F8]'
                  }`}
                >
                  {isEditingThis ? (
                    <form
                      onSubmit={(e) => handleSaveRename(e, opt)}
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1.5 w-full"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') handleCancelRename(e);
                        }}
                        className="flex-1 min-w-0 px-2.5 py-1 text-xs bg-white border border-[#8C0000]/40 rounded-lg font-bold text-[#260000] outline-none"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-lg bg-[#8C0000] text-[#FFE100] text-[11px] font-extrabold hover:bg-[#260000] transition cursor-pointer shrink-0 outline-none"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelRename}
                        title="Batal ubah"
                        className="p-1 rounded-lg text-gray-500 hover:bg-gray-100 transition cursor-pointer shrink-0 outline-none"
                      >
                        <X size={13} />
                      </button>
                    </form>
                  ) : isDeletingThis ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center justify-between gap-1.5 w-full"
                    >
                      <span className="text-xs font-bold text-red-700 truncate">
                        Hapus &quot;{opt}&quot;?
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => handleConfirmDelete(e, opt)}
                          className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-extrabold transition cursor-pointer outline-none"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelDelete}
                          title="Batal hapus"
                          className="p-1 rounded-lg text-gray-500 hover:bg-white transition cursor-pointer outline-none"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onChange(opt);
                          setIsOpen(false);
                        }}
                        className="flex-1 text-left truncate cursor-pointer outline-none"
                      >
                        {opt}
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        {onRenameOption && (
                          <button
                            type="button"
                            title={`Ubah nama kategori "${opt}"`}
                            onClick={(e) => handleStartRename(e, opt)}
                            className="p-1 rounded-md text-[#260000]/60 hover:text-[#8C0000] hover:bg-black/5 transition cursor-pointer outline-none"
                          >
                            <Pencil size={13} />
                          </button>
                        )}
                        {onDeleteOption && (
                          <button
                            type="button"
                            title={`Hapus kategori "${opt}"`}
                            onClick={(e) => handleStartDelete(e, opt)}
                            className="p-1 rounded-md text-[#260000]/60 hover:text-red-600 hover:bg-red-50 transition cursor-pointer outline-none"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                        {isSelected && (
                          <Check size={15} strokeWidth={2.5} className="text-[#8C0000]" />
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}

          {onAddNew && (
            <div className="mt-1 pt-1.5 border-t border-gray-100 px-3.5 pb-1">
              {!isAdding ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRenamingOpt(null);
                    setDeletingOpt(null);
                    setIsAdding(true);
                  }}
                  className="w-full py-1.5 text-left text-xs font-extrabold text-[#8C0000] hover:text-[#260000] inline-flex items-center gap-1.5 transition cursor-pointer outline-none"
                >
                  <Plus size={14} strokeWidth={2.5} />
                  <span>{addNewLabel}</span>
                </button>
              ) : (
                <form
                  onSubmit={handleSaveNew}
                  onClick={(e) => e.stopPropagation()}
                  className="space-y-2 py-1"
                >
                  <input
                    type="text"
                    autoFocus
                    value={newOptionText}
                    onChange={(e) => setNewOptionText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setIsAdding(false);
                        setNewOptionText('');
                      }
                    }}
                    placeholder={addNewPlaceholder}
                    className="w-full px-3 py-1.5 text-xs bg-[#FBF8F8] border border-gray-200 rounded-lg font-bold text-[#260000] outline-none focus:border-[#8C0000]"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAdding(false);
                        setNewOptionText('');
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-gray-600 hover:bg-gray-100 cursor-pointer outline-none"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1 rounded-lg bg-[#8C0000] text-[#FFE100] text-[11px] font-extrabold hover:bg-[#260000] transition cursor-pointer outline-none"
                    >
                      Tambah
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}