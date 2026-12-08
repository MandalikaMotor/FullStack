import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Plus, X } from 'lucide-react';

export default function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Pilih opsi...',
  className = '',
  buttonClassName = '',
  onAddNew,
  addNewLabel = 'Tambah Kategori Baru',
  addNewPlaceholder = 'Nama kategori baru...',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newOptionText, setNewOptionText] = useState('');
  const containerRef = useRef(null);

  const normalizedOptions = options.map((opt) =>
    typeof opt === 'string' ? { label: opt, value: opt } : opt
  );

  const selectedOption = normalizedOptions.find((opt) => opt.value === value);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setIsAdding(false);
        setNewOptionText('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleConfirmAddNew = () => {
    const trimmed = newOptionText.trim();
    if (!trimmed || !onAddNew) return;
    onAddNew(trimmed);
    onChange(trimmed);
    setNewOptionText('');
    setIsAdding(false);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => !prev);
          if (isOpen) {
            setIsAdding(false);
            setNewOptionText('');
          }
        }}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs sm:text-sm bg-[#FBF8F8] hover:bg-[#F5F0F0] text-[#260000] font-semibold rounded-xl transition-colors cursor-pointer outline-none focus:outline-none ${
          isOpen ? 'ring-2 ring-[#8C0000]/25 bg-white' : ''
        } ${buttonClassName}`}
      >
        <span className="truncate">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          size={16}
          className={`text-[#8C0000] shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 bg-white rounded-2xl shadow-xl py-1.5 max-h-72 overflow-y-auto border border-gray-100">
          {normalizedOptions.map((opt) => {
            const isSelected = opt.value === value;

            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                  setIsAdding(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs sm:text-sm transition-colors cursor-pointer outline-none ${
                  isSelected
                    ? 'bg-[#8C0000] text-[#FFE100] font-extrabold'
                    : 'text-[#260000] font-semibold hover:bg-[#FFF8D6]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check size={15} className="text-[#FFE100] shrink-0" />}
              </button>
            );
          })}

          {/* Bagian Tambah Kategori Baru di dalam Dropdown */}
          {onAddNew && (
            <div className="mt-1 pt-1 border-t border-gray-100 px-2 pb-1">
              {!isAdding ? (
                <button
                  type="button"
                  onClick={() => setIsAdding(true)}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-extrabold text-[#8C0000] hover:bg-[#FFF8D6] transition-colors cursor-pointer outline-none"
                >
                  <Plus size={14} strokeWidth={2.5} />
                  <span>{addNewLabel}</span>
                </button>
              ) : (
                <div className="p-1.5 space-y-2 bg-[#FBF8F8] rounded-xl">
                  <input
                    type="text"
                    autoFocus
                    value={newOptionText}
                    onChange={(e) => setNewOptionText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleConfirmAddNew();
                      } else if (e.key === 'Escape') {
                        setIsAdding(false);
                        setNewOptionText('');
                      }
                    }}
                    placeholder={addNewPlaceholder}
                    className="w-full px-2.5 py-1.5 text-xs bg-white rounded-lg font-semibold text-[#260000] outline-none focus:ring-2 focus:ring-[#8C0000]/25"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAdding(false);
                        setNewOptionText('');
                      }}
                      className="p-1 rounded-lg text-gray-500 hover:bg-gray-200 cursor-pointer outline-none"
                      title="Batal"
                    >
                      <X size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmAddNew}
                      className="px-2.5 py-1 rounded-lg bg-[#FFE100] hover:bg-[#f5d800] text-[#260000] text-[11px] font-extrabold cursor-pointer outline-none"
                    >
                      Tambah
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}