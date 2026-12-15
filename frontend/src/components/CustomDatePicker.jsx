import { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function parseISODate(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return new Date();
  const [y, m, d] = isoStr.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

function toISODate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(isoStr) {
  const date = parseISODate(isoStr);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export default function CustomDatePicker({
  value,
  onChange,
  size = 'md',
  align = 'left',
  className = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedDate = parseISODate(value);
  const [viewYear, setViewYear] = useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDate.getMonth());
  const containerRef = useRef(null);

  useEffect(() => {
    const parsed = parseISODate(value);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const calendarCells = [];
  for (let i = 0; i < firstDayOfMonth; i += 1) {
    calendarCells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    calendarCells.push(new Date(viewYear, viewMonth, d));
  }

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (dateObj) => {
    onChange(toISODate(dateObj));
    setIsOpen(false);
  };

  const handleSelectToday = () => {
    const now = new Date();
    onChange(toISODate(now));
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setIsOpen(false);
  };

  const todayISO = toISODate(new Date());
  const isCompact = size === 'sm';

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 text-left rounded-xl border font-extrabold text-[#260000] transition-all duration-150 cursor-pointer outline-none ${
          isCompact
            ? 'px-3 py-1.5 text-xs whitespace-nowrap'
            : 'px-3.5 py-2 text-xs sm:text-sm whitespace-nowrap'
        } ${
          isOpen
            ? 'bg-white border-[#8C0000] ring-2 ring-[#FFE100]/75 shadow-xs'
            : 'bg-white border-gray-200 hover:border-[#8C0000]/60 shadow-2xs'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Calendar size={isCompact ? 14 : 15} className="text-[#8C0000] shrink-0" />
          <span className="truncate">{formatDisplayDate(value)}</span>
        </span>
        <ChevronDown
          size={isCompact ? 14 : 15}
          className={`shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#8C0000]' : 'text-[#260000]'
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute ${
            align === 'right' ? 'right-0' : 'left-0'
          } mt-2 z-50 w-72 bg-white rounded-2xl border border-[#8C0000]/25 shadow-[0_14px_32px_rgba(38,0,0,0.16)] p-3.5 select-none`}
        >
          {/* Navigasi Bulan & Tahun */}
          <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-gray-100">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="w-7 h-7 rounded-lg hover:bg-[#FFE100]/35 text-[#260000] hover:text-[#8C0000] flex items-center justify-center transition cursor-pointer outline-none"
            >
              <ChevronLeft size={16} />
            </button>

            <span className="text-xs font-extrabold text-[#260000]">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>

            <button
              type="button"
              onClick={handleNextMonth}
              className="w-7 h-7 rounded-lg hover:bg-[#FFE100]/35 text-[#260000] hover:text-[#8C0000] flex items-center justify-center transition cursor-pointer outline-none"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Header Hari */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {DAY_LABELS.map((day) => (
              <span
                key={day}
                className="text-[10px] font-extrabold text-[#8C0000] uppercase py-1"
              >
                {day}
              </span>
            ))}
          </div>

          {/* Grid Tanggal */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {calendarCells.map((cellDate, idx) => {
              if (!cellDate) {
                return <span key={`empty-${idx}`} className="h-8" />;
              }
              const cellISO = toISODate(cellDate);
              const isSelected = cellISO === value;
              const isToday = cellISO === todayISO;

              return (
                <button
                  key={cellISO}
                  type="button"
                  onClick={() => handleSelectDay(cellDate)}
                  className={`h-8 rounded-lg text-xs transition-all cursor-pointer outline-none ${
                    isSelected
                      ? 'bg-[#FFE100] text-[#8C0000] font-black ring-1 ring-[#8C0000]/40'
                      : isToday
                        ? 'bg-[#8C0000]/10 text-[#8C0000] font-extrabold hover:bg-[#FFE100]/35'
                        : 'text-[#260000] font-semibold hover:bg-[#FFE100]/25 hover:text-[#8C0000]'
                  }`}
                >
                  {cellDate.getDate()}
                </button>
              );
            })}
          </div>

          {/* Footer Cepat: Hari Ini */}
          <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between">
            <span className="text-[10px] font-semibold text-gray-400">
              Pilih tanggal laporan
            </span>
            <button
              type="button"
              onClick={handleSelectToday}
              className="px-2.5 py-1 rounded-lg bg-[#8C0000] hover:bg-[#6d0000] text-[#FFE100] text-[11px] font-extrabold transition cursor-pointer outline-none"
            >
              Hari Ini
            </button>
          </div>
        </div>
      )}
    </div>
  );
}