import { useEffect, useState } from 'react';
import {
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { queryKeys, searchPlaces, setCatalogFilesPlace } from '../api';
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

interface PlacePickerDialogProps {
  serverId: string;
  /** uuid файлов каталога, которым задаётся место. */
  catalogFileIds: string[];
  /** Показать «Вернуть автоматическое» (у файла есть ручное место или выбрано несколько). */
  allowReset?: boolean;
  onClose: () => void;
  onDone: () => void;
}

/** «Указать место»: поиск по справочнику мест узла и ручная привязка (places.md §5.6). */
export default function PlacePickerDialog({
  serverId,
  catalogFileIds,
  allowReset = false,
  onClose,
  onDone,
}: PlacePickerDialogProps) {
  const { showToast } = useToast();
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [value, setValue] = useState<PlaceSearchItem | null>(null);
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

  const submit = async (placeId: number | null) => {
    setSaving(true);
    try {
      const result = await setCatalogFilesPlace(serverId, catalogFileIds, placeId);
      showToast(
        placeId === null
          ? `Место будет определено по координатам (${result.updated})`
          : `Место указано: ${result.updated}`,
        'success',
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
        Указать место{catalogFileIds.length > 1 ? ` (${catalogFileIds.length} файлов)` : ''}
      </DialogTitle>
      <DialogContent>
        <Autocomplete
          sx={{ mt: 1 }}
          options={options}
          value={value}
          onChange={(_, next) => setValue(next)}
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
          Ручное место заменяет определённое по координатам. Страна и регион подставятся сами.
        </Typography>
      </DialogContent>
      <DialogActions>
        {allowReset && (
          <Button disabled={saving} onClick={() => submit(null)} sx={{ mr: 'auto' }}>
            Вернуть автоматическое
          </Button>
        )}
        <Button onClick={onClose}>Отмена</Button>
        <Button
          variant="contained"
          disabled={saving || value === null}
          onClick={() => value && submit(value.place_id)}
        >
          Сохранить
        </Button>
      </DialogActions>
    </Dialog>
  );
}
