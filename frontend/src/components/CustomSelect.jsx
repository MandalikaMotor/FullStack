import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Plus, X } from 'lucide-react';

export default function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Pilih opsi...',
  icon: LeftIcon,
  className = '',
  buttonClassName = '',
  menuClassName = '',
  size = 'md',
  menuAlign = 'left',
  onAddNew,
  addNewLabel = 'Tambah Kategori Baru',
  addNewPlaceholder = 'Nama kategori baru...',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newOptionText, setNewOptionText] = useState('');
  const containerRef = useRef(null);

  const normalizedOptions = options.map((opt) =>
    typeof opt === 'object' && opt !== null ? opt : { label: String(opt), value: opt }
  );

  const selectedOption = normalizedOptions.find(
    (opt) => String(opt.value) === String(value)
  );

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

  const isCompact = size === 'sm';

  return (
    <div
      ref={containerRef}
      className={`relative ${isCompact ? 'inline-block w-auto' : 'w-full'} ${className}`}
    >
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => !prev);
          if (isOpen) {
            setIsAdding(false);
            setNewOptionText('');
          }
        }}
        className={`w-full flex items-center justify-between gap-2.5 text-left rounded-xl border font-extrabold text-[#260000] transition-all duration-150 cursor-pointer outline-none ${
          isCompact
            ? 'px-3.5 py-2 text-xs whitespace-nowrap'
            : 'px-3.5 py-2 text-xs sm:text-sm'
        } ${
          isOpen
            ? 'bg-white border-[#8C0000] ring-2 ring-[#FFE100]/75 shadow-xs'
            : 'bg-white border-gray-200 hover:border-[#8C0000]/60 shadow-2xs'
        } ${buttonClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {LeftIcon && (
            <LeftIcon
              size={isCompact ? 15 : 15}
              className="text-[#8C0000] shrink-0"
            />
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          size={isCompact ? 15 : 15}
          className={`shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#8C0000]' : 'text-[#8C0000]'
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute ${
            menuAlign === 'right' ? 'right-0' : 'left-0'
          } ${
            isCompact ? 'min-w-[210px]' : 'w-full'
          } mt-2 z-50 bg-white rounded-2xl shadow-[0_14px_32px_rgba(38,0,0,0.14)] py-1.5 max-h-72 overflow-y-auto border border-gray-100 ${menuClassName}`}
        >
          {normalizedOptions.map((opt, index) => {
            const isSelected = String(opt.value) === String(value);

            return (
              <button
                key={`${String(opt.value)}-${index}`}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                  setIsAdding(false);
                }}
                className={`w-full flex items-center justify-between gap-3 text-left transition-colors cursor-pointer outline-none ${
                  isCompact
                    ? 'px-4 py-2.5 text-xs whitespace-nowrap'
                    : 'px-4 py-2.5 text-xs sm:text-sm'
                } ${
                  isSelected
                    ? 'bg-[#FFE100]/55 text-[#8C0000] font-extrabold'
                    : 'text-[#260000] font-bold hover:bg-[#FFE100]/20 hover:text-[#8C0000]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && (
                  <Check size={15} className="text-[#8C0000] shrink-0" strokeWidth={2.5} />
                )}
              </button>
            );
          })}

          {onAddNew && (
            <div className="mt-1 pt-1 border-t border-gray-100 px-2 pb-1">
              {!isAdding ? (
                <button
                  type="button"
                  onClick={() => setIsAdding(true)}
                  className="w-full flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-extrabold text-[#8C0000] hover:bg-[#FFE100]/25 transition-colors cursor-pointer outline-none"
                >
                  <Plus size={14} strokeWidth={2.5} />
                  <span>{addNewLabel}</span>
                </button>
              ) : (
                <div className="p-2 space-y-2 bg-[#F4F5F7] border border-gray-200 rounded-xl">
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
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-gray-200 rounded-lg font-semibold text-[#260000] focus:border-[#8C0000] outline-none"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAdding(false);
                        setNewOptionText('');
                      }}
                      className="p-1 rounded-md text-[#260000]/65 hover:bg-black/5 cursor-pointer outline-none"
                      title="Batal"
                    >
                      <X size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmAddNew}
                      className="px-2.5 py-1 rounded-lg bg-[#FFE100] hover:bg-[#f2d500] text-[#260000] text-[11px] font-extrabold cursor-pointer outline-none"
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