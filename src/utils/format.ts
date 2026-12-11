function zeroPad(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/** ISO-строка → локальное время `ДД.ММ.ГГГГ ЧЧ:ММ`. */
export function formatDate(isoString?: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const day = zeroPad(date.getDate());
  const month = zeroPad(date.getMonth() + 1);
  const year = date.getFullYear();
  const hours = zeroPad(date.getHours());
  const minutes = zeroPad(date.getMinutes());
  return `${day}.${month}.${year} ${hours}:${minutes}`;
}

/** Размер в байтах → строка в КБ (как в старом приложении). */
export function formatSize(size?: number | null): string {
  if (size == null || Number.isNaN(size)) return '';
  return `${(size / 1024).toFixed(2)} KB`;
}

/** Длительность видео в секундах → «м:сс» / «ч:мм:сс»; меньше секунды → «<1 с». */
export function formatDuration(seconds?: number | null): string {
  if (seconds == null || Number.isNaN(seconds) || seconds < 0) return '';
  if (seconds < 1) return '<1 с';
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) return `${hours}:${zeroPad(minutes)}:${zeroPad(secs)}`;
  return `${minutes}:${zeroPad(secs)}`;
}

/** Дата файла: предпочитаем created_at (каталог), затем created (хранилище). */
export function fileDate(file: { created_at?: string | null; created?: string | null }): string {
  return formatDate(file.created_at ?? file.created);
}

const MONTHS_NOMINATIVE = [
  'январь', 'февраль', 'март', 'апрель', 'май', 'июнь',
  'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь',
];

/** Дата съёмки с учётом точности: «01.07.2025 14:30», «01.07.2025», «июль 2025», «2025», «2019–2021». */
export function formatTakenDate(value: {
  date_from: string;
  date_to: string;
  taken_at: string | null;
  precision: 'datetime' | 'day' | 'month' | 'year' | 'years';
}): string {
  const [year, month, day] = value.date_from.split('-');
  switch (value.precision) {
    case 'datetime': {
      const time = value.taken_at?.slice(11, 16);
      return time ? `${day}.${month}.${year} ${time}` : `${day}.${month}.${year}`;
    }
    case 'day':
      return `${day}.${month}.${year}`;
    case 'month':
      return `${MONTHS_NOMINATIVE[Number(month) - 1] ?? month} ${year}`;
    case 'year':
      return year;
    case 'years':
      return `${year}–${value.date_to.slice(0, 4)}`;
    default:
      return value.date_from;
  }
}
