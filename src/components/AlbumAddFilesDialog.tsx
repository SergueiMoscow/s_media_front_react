import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { addAlbumItems, fetchCatalogContent, fetchStorages, queryKeys } from '../api';
import { errorMessageFromResponse } from '../api/client';
import { canAnnotate, defaultCatalogRequest, type FileObject } from '../types/models';
import { useSelection } from '../hooks/useSelection';
import { catalogPreviewUrl, isImageType, isVideoType } from '../utils/media';
import PaginationBar from './PaginationBar';
import { useToast } from './ToastContext';

interface AlbumAddFilesDialogProps {
  open: boolean;
  albumId: string;
  serverId: string;
  onClose: () => void;
  onAdded: (added: number, skipped: number, rejected: number) => void;
}

interface SelectedFile {
  id: string;
  type: string;
}

const SELECT_ALL_PER_PAGE = 200;

/**
 * Диалог «Добавить файлы» в альбом: выбор хранилища узла альбома,
 * просмотр каталога с мультивыбором и пакетное добавление.
 */
export default function AlbumAddFilesDialog({
  open,
  albumId,
  serverId,
  onClose,
  onAdded,
}: AlbumAddFilesDialogProps) {
  const { showToast } = useToast();
  const [storageId, setStorageId] = useState('');
  const [filter, setFilter] = useState(() => ({ ...defaultCatalogRequest(), per_page: 50 }));
  const selection = useSelection<SelectedFile>();
  const [saving, setSaving] = useState(false);
  const [selectingAll, setSelectingAll] = useState(false);

  useEffect(() => {
    if (open) {
      setStorageId('');
      setFilter({ ...defaultCatalogRequest(), per_page: 50 });
      selection.clear();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const storagesQuery = useQuery({
    queryKey: queryKeys.storages(serverId),
    queryFn: () => fetchStorages(serverId),
    enabled: open,
  });

  const catalogQuery = useQuery({
    queryKey: queryKeys.catalogContent(serverId, storageId, filter),
    queryFn: () => fetchCatalogContent(serverId, storageId, filter),
    enabled: open && Boolean(storageId),
  });

  const files = catalogQuery.data?.files ?? [];
  const total = catalogQuery.data?.pagination.items ?? 0;

  const toggle = (file: FileObject) => {
    if (file.id) selection.toggle(file.id, { id: file.id, type: file.type });
  };

  const selectAll = async () => {
    if (total === 0) return;
    setSelectingAll(true);
    try {
      const pages = Math.ceil(total / SELECT_ALL_PER_PAGE);
      const collected: SelectedFile[] = [];
      for (let p = 1; p <= pages; p++) {
        const res = await fetchCatalogContent(serverId, storageId, {
          ...filter,
          page: p,
          per_page: SELECT_ALL_PER_PAGE,
        });
        for (const file of res.files) {
          if (file.id) collected.push({ id: file.id, type: file.type });
        }
      }
      selection.setMany(collected.map((f) => [f.id, f] as [string, SelectedFile]));
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;
      showToast(errorMessageFromResponse(data) || 'Ошибка загрузки', 'error');
    } finally {
      setSelectingAll(false);
    }
  };

  const handleAdd = async () => {
    if (selection.size === 0) return;
    setSaving(true);
    try {
      const items = selection.values.map((f) => ({ catalog_file_id: f.id, type: f.type }));
      const result = await addAlbumItems(albumId, items);
      onAdded(result.added.length, result.skipped.length, result.rejected?.length ?? 0);
      onClose();
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;
      showToast(errorMessageFromResponse(data) || 'Ошибка добавления файлов', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Добавить файлы</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <FormControl fullWidth>
            <InputLabel id="add-files-storage-label">Хранилище</InputLabel>
            <Select
              labelId="add-files-storage-label"
              label="Хранилище"
              value={storageId}
              onChange={(event) => {
                selection.clear();
                setStorageId(event.target.value);
              }}
            >
              {(storagesQuery.data ?? []).filter((s) => canAnnotate(s.access)).map((storage) => (
                <MenuItem key={storage.id} value={storage.id}>
                  {storage.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {catalogQuery.isLoading && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress />
            </Box>
          )}

          {catalogQuery.isError && (
            <Typography color="error">
              {errorMessageFromResponse(
                axios.isAxiosError(catalogQuery.error) ? catalogQuery.error.response?.data : undefined,
              )}
            </Typography>
          )}

          {catalogQuery.isSuccess && files.length === 0 && (
            <Typography color="text.secondary">В каталоге нет файлов.</Typography>
          )}

          {catalogQuery.isSuccess && files.length > 0 && (
            <>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Button size="small" onClick={selectAll} disabled={selectingAll || total === 0}>
                  {selectingAll ? 'Загрузка…' : `Выбрать все (${total})`}
                </Button>
                {selection.size > 0 && (
                  <>
                    <Typography variant="body2">Выбрано: {selection.size}</Typography>
                    <Button size="small" onClick={selection.clear}>
                      Сбросить
                    </Button>
                  </>
                )}
              </Box>

              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
                {files.map((file: FileObject) => (
                  <PickerCard
                    key={file.id ?? file.name ?? ''}
                    file={file}
                    serverId={serverId}
                    checked={Boolean(file.id && selection.has(file.id))}
                    onToggle={() => toggle(file)}
                  />
                ))}
              </Box>
              <PaginationBar
                page={catalogQuery.data.pagination.page}
                totalItems={catalogQuery.data.pagination.items}
                perPage={catalogQuery.data.pagination.per_page || filter.per_page}
                onChange={(page) => setFilter((prev) => ({ ...prev, page }))}
              />
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Отмена</Button>
        <Button
          variant="contained"
          disabled={selection.size === 0 || saving || selectingAll}
          onClick={handleAdd}
        >
          Добавить ({selection.size})
        </Button>
      </DialogActions>
    </Dialog>
  );
}

interface PickerCardProps {
  file: FileObject;
  serverId: string;
  checked: boolean;
  onToggle: () => void;
}

function PickerCard({ file, serverId, checked, onToggle }: PickerCardProps) {
  const image = isImageType(file.type);
  const video = isVideoType(file.type);
  const id = file.id ?? '';

  return (
    <Box
      onClick={onToggle}
      sx={{
        width: 150,
        border: '1px solid',
        borderColor: checked ? 'primary.main' : 'divider',
        borderRadius: 1,
        overflow: 'hidden',
        cursor: 'pointer',
        position: 'relative',
      }}
    >
      <Checkbox
        checked={checked}
        size="small"
        sx={{ position: 'absolute', top: 0, left: 0, zIndex: 1 }}
        onClick={(event) => event.stopPropagation()}
        onChange={onToggle}
      />
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', bgcolor: 'action.hover', height: 120 }}>
        {image || video ? (
          <img
            src={catalogPreviewUrl(serverId, id)}
            alt=""
            loading="lazy"
            style={{ maxWidth: '100%', maxHeight: 120, objectFit: 'contain' }}
          />
        ) : (
          <Typography variant="caption" color="text.secondary">
            {file.type}
          </Typography>
        )}
      </Box>
      <Box sx={{ p: 0.5, fontSize: '0.75rem', color: 'text.secondary' }}>
        {file.name ?? file.type}
      </Box>
    </Box>
  );
}
