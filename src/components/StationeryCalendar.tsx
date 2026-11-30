import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react';

interface StationeryCalendarProps {
  selectedDate: Date | null;
  onSelectDate: (date: Date) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isSameDay(a: Date | null, b: Date): boolean {
  if (!a) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function toInputValue(date: Date | null): string {
  if (!date) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const StationeryCalendar: React.FC<StationeryCalendarProps> = ({
  selectedDate,
  onSelectDate,
}) => {
  const today = useMemo(() => startOfDay(new Date()), []);
  const [viewYear, setViewYear] = useState<number>(
    selectedDate ? selectedDate.getFullYear() : today.getFullYear()
  );
  const [viewMonth, setViewMonth] = useState<number>(
    selectedDate ? selectedDate.getMonth() : today.getMonth()
  );

  const canGoPrev =
    viewYear > today.getFullYear() ||
    (viewYear === today.getFullYear() && viewMonth > today.getMonth());

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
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

  const daysInMonth = useMemo(() => {
    const firstDayWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ date: Date | null; key: string }> = [];
    for (let i = 0; i < firstDayWeekday; i++) {
      cells.push({ date: null, key: `empty-${i}` });
    }
    for (let day = 1; day <= totalDays; day++) {
      const cellDate = new Date(viewYear, viewMonth, day);
      cells.push({ date: cellDate, key: `${viewYear}-${viewMonth}-${day}` });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handleNativeDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!val) return;
    const [y, m, d] = val.split('-').map(Number);
    if (!y || !m || !d) return;
    const picked = new Date(y, m - 1, d);
    if (picked < today) return;
    setViewYear(picked.getFullYear());
    setViewMonth(picked.getMonth());
    onSelectDate(picked);
  };

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl bg-[#FFF9FB] border border-rose-200/80 p-4 sm:p-5">
      {/* Month navigation header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-rose-100">
        <button
          type="button"
          onClick={handlePrevMonth}
          disabled={!canGoPrev}
          aria-label="Previous month"
          className="inline-flex items-center justify-center w-10 h-10 rounded-full text-rose-700 hover:bg-rose-100/70 disabled:opacity-30 disabled:pointer-events-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <h3 className="font-serif text-lg font-semibold text-[#3D1D2A] tracking-tight tabular-nums">
          {MONTHS[viewMonth]} {viewYear}
        </h3>

        <button
          type="button"
          onClick={handleNextMonth}
          aria-label="Next month"
          className="inline-flex items-center justify-center w-10 h-10 rounded-full text-rose-700 hover:bg-rose-100/70 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 pt-3 pb-1.5 text-center">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="text-xs font-medium text-[#8C5A6C] py-1"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar days */}
      <div className="grid grid-cols-7 gap-1" role="grid" aria-label="Choose a date">
        {daysInMonth.map(({ date, key }) => {
          if (!date) {
            return <div key={key} className="h-10 sm:h-11" aria-hidden="true" />;
          }

          const isPast = date < today;
          const isToday = isSameDay(today, date);
          const isSelected = isSameDay(selectedDate, date);

          return (
            <button
              key={key}
              type="button"
              disabled={isPast}
              onClick={() => onSelectDate(date)}
              aria-label={date.toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
              aria-pressed={isSelected}
              className={`relative h-10 sm:h-11 w-full rounded-xl text-sm font-medium tabular-nums transition-all duration-150 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 ${
                isPast
                  ? 'text-rose-300/70 cursor-not-allowed'
                  : isSelected
                  ? 'bg-rose-600 text-white shadow-sm scale-[1.03] cursor-pointer font-semibold'
                  : isToday
                  ? 'bg-rose-100/90 text-rose-800 hover:bg-rose-200/80 cursor-pointer font-semibold'
                  : 'text-[#3D1D2A] hover:bg-rose-100/60 cursor-pointer'
              }`}
            >
              <span>{date.getDate()}</span>
              {isSelected && (
                <Heart
                  aria-hidden="true"
                  className="w-2.5 h-2.5 fill-white stroke-white absolute top-1 right-1"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Direct date input sync */}
      <div className="mt-4 pt-3 border-t border-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <label
          htmlFor="native-date-picker"
          className="text-xs font-medium text-[#7A4E5E]"
        >
          Or jump directly to a date:
        </label>
        <input
          id="native-date-picker"
          type="date"
          min={toInputValue(today)}
          value={toInputValue(selectedDate)}
          onChange={handleNativeDateChange}
          className="px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-sm text-[#3D1D2A] tabular-nums focus-visible:outline-2 focus-visible:outline-rose-500 cursor-pointer"
        />
      </div>
    </div>
  );
};
