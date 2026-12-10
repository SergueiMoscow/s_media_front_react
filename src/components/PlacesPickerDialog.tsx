import { useEffect, useState } from 'react';
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { queryKeys, searchPlaces, setFilesPlaces, type FilesSelectionBody } from '../api';
import type { PlaceSearchItem } from '../types/places';
import { placeName } from '../types/places';
import { analyzerErrorMessage } from '../utils/analyzer';
import { useToast } from './ToastContext';

const LEVEL_LABELS: Record<PlaceSearchItem['level'], string> = {
  country: 'страна',
  region: 'регион',
  city: 'город',
};

const SEARCH_DEBOUNCE_MS = 300;

interface PlacesPickerDialogProps {
  serverId: string;
  /** Файлы: id каталога (каталог, просмотр) или пути (браузер хранилища). */
  selection: FilesSelectionBody;
  /** Сколько файлов выбрано (для заголовка). */
  count: number;
  /** Показать «Вернуть автоматическое». */
  allowReset?: boolean;
  onClose: () => void;
  onDone: () => void;
}

/** «Указать место» для набора файлов: мультивыбор мест справочника
 * (например, город и страна) с разворачиванием иерархии на стороне анализатора. */
export default function PlacesPickerDialog({
  serverId,
  selection,
  count,
  allowReset = true,
  onClose,
  onDone,
}: PlacesPickerDialogProps) {
  const { showToast } = useToast();
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<PlaceSearchItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(input.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [input]);

  const searchQuery = useQuery({
    queryKey: queryKeys.placeSearch(serverId, query),
    queryFn: () => searchPlaces(serverId, query),
    enabled: query.length >= 2,
    staleTime: 60_000,
  });

  const submit = async (placeIds: number[]) => {
    setSaving(true);
    try {
      const { updated, skipped } = await setFilesPlaces(serverId, selection, placeIds);
      const base =
        placeIds.length === 0 ? `Авторасчёт мест включён (${updated})` : `Места указаны: ${updated}`;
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

  const options = searchQuery.data ?? [];

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        Указать место{count > 1 ? ` (${count} файлов)` : ''}
      </DialogTitle>
      <DialogContent>
        <Autocomplete
          multiple
          disableCloseOnSelect
          sx={{ mt: 1 }}
          options={options}
          value={selected}
          onChange={(_, next) => setSelected(next)}
          inputValue={input}
          onInputChange={(_, next) => setInput(next)}
          filterOptions={(x) => x}
          getOptionLabel={(option) => option.path}
          isOptionEqualToValue={(a, b) => a.place_id === b.place_id}
          loading={searchQuery.isFetching}
          noOptionsText={query.length < 2 ? 'Введите хотя бы 2 буквы' : 'Ничего не найдено'}
          renderOption={(props, option) => {
            const { key, ...rest } = props;
            return (
              <Box component="li" key={key} {...rest}>
                <Box>
                  <Typography variant="body2">{placeName(option)}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {LEVEL_LABELS[option.level]} · {option.path}
                  </Typography>
                </Box>
              </Box>
            );
          }}
          renderValue={(value, getItemProps) =>
            value.map((option, index) => {
              const { key, onDelete } = getItemProps({ index });
              return (
                <Chip
                  key={key}
                  size="small"
                  label={placeName(option)}
                  title={option.path}
                  onDelete={onDelete}
                />
              );
            })
          }
          loadingText="Поиск…"
          renderInput={(params) => (
            <TextField {...params} autoFocus label="Город, регион или страна" />
          )}
        />
        {searchQuery.isError && (
          <Typography variant="body2" color="error" sx={{ mt: 1 }}>
            {analyzerErrorMessage(searchQuery.error)}
          </Typography>
        )}
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          Можно выбрать несколько мест (например, город и страну). Страна и регион подставятся сами.
          Ручные места заменяют определённые по координатам.
        </Typography>
      </DialogContent>
      <DialogActions>
        {allowReset && (
          <Button disabled={saving} onClick={() => submit([])} sx={{ mr: 'auto' }}>
            Вернуть автоматическое
          </Button>
        )}
        <Button onClick={onClose}>Отмена</Button>
        <Button
          variant="contained"
          disabled={saving || selected.length === 0}
          onClick={() => submit(selected.map((place) => place.place_id))}
        >
          Сохранить
        </Button>
      </DialogActions>
    </Dialog>
  );
}
