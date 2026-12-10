import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { setFilesDate, type FilesSelectionBody } from '../api';
import { analyzerErrorMessage } from '../utils/analyzer';
import { useToast } from './ToastContext';

type Mode = 'day' | 'month' | 'year' | 'years';

const YEAR_RE = /^\d{4}$/;

/** Значение для API: 'YYYY-MM-DD' | 'YYYY-MM' | 'YYYY' | 'YYYY-YYYY' или null (ошибка ввода). */
function buildValue(mode: Mode, day: string, month: string, year: string, yearTo: string) {
  if (mode === 'day') return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
  if (mode === 'month') return /^\d{4}-\d{2}$/.test(month) ? month : null;
  if (mode === 'year') return YEAR_RE.test(year) ? year : null;
  if (YEAR_RE.test(year) && YEAR_RE.test(yearTo) && Number(year) < Number(yearTo)) {
    return `${year}-${yearTo}`;
  }
  return null;
}

interface DatePickerDialogProps {
  serverId: string;
  selection: FilesSelectionBody;
  count: number;
  onClose: () => void;
  onDone: () => void;
}

/** «Указать дату» съёмки: полная дата, месяц, год или диапазон лет (places.md §10). */
export default function DatePickerDialog({
  serverId,
  selection,
  count,
  onClose,
  onDone,
}: DatePickerDialogProps) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<Mode>('day');
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [yearTo, setYearTo] = useState('');
  const [saving, setSaving] = useState(false);

  const value = buildValue(mode, day, month, year, yearTo);

  const submit = async (date: string | null) => {
    setSaving(true);
    try {
      const { updated, skipped } = await setFilesDate(serverId, selection, date);
      const base =
        date === null ? `Дата будет определена автоматически (${updated})` : `Дата указана: ${updated}`;
      showToast(
        skipped > 0 ? `${base}, пропущено ${skipped} (не просканировано)` : base,
        skipped > 0 ? 'warning' : 'success',
      );
      onDone();
    } catch (error) {
      showToast(analyzerErrorMessage(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Указать дату{count > 1 ? ` (${count} файлов)` : ''}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={mode}
            onChange={(_, next: Mode | null) => next && setMode(next)}
          >
            <ToggleButton value="day">Дата</ToggleButton>
            <ToggleButton value="month">Месяц</ToggleButton>
            <ToggleButton value="year">Год</ToggleButton>
            <ToggleButton value="years">Годы</ToggleButton>
          </ToggleButtonGroup>
          {mode === 'day' && (
            <TextField
              type="date"
              label="Дата"
              value={day}
              onChange={(e) => setDay(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          )}
          {mode === 'month' && (
            <TextField
              type="month"
              label="Месяц"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          )}
          {(mode === 'year' || mode === 'years') && (
            <Stack direction="row" spacing={1}>
              <TextField
                label={mode === 'years' ? 'С года' : 'Год'}
                value={year}
                onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              />
              {mode === 'years' && (
                <TextField
                  label="По год"
                  value={yearTo}
                  onChange={(e) => setYearTo(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                />
              )}
            </Stack>
          )}
          <Typography variant="caption" color="text.secondary">
            Ручная дата заменяет определённую по фото, имени файла или папке.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={saving} onClick={() => submit(null)} sx={{ mr: 'auto' }}>
          Вернуть автоматическую
        </Button>
        <Button onClick={onClose}>Отмена</Button>
        <Button variant="contained" disabled={saving || value === null} onClick={() => submit(value)}>
          Сохранить
        </Button>
      </DialogActions>
    </Dialog>
  );
}
