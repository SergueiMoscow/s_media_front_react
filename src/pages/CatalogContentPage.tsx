import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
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
  TextField,
  Typography,
} from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { addAlbumItems, createAlbum, fetchAlbums, fetchCatalogContent, fetchTags, queryKeys } from '../api';
import { errorMessageFromResponse } from '../api/client';
import { isImageType } from '../utils/media';
import { defaultCatalogRequest, type FileObject, type RequestParams } from '../types/models';
import { useSelection } from '../hooks/useSelection';
import FileCard from '../components/FileCard';
import FilterPanel from '../components/FilterPanel';
import PaginationBar from '../components/PaginationBar';
import Lightbox from '../components/Lightbox';
import EmptyState from '../components/EmptyState';
import { useToast } from '../components/ToastContext';

interface AlbumPickerState {
  open: boolean;
  albumId: string; // '' = создать новый
  newName: string;
}

interface SelectedFile {
  id: string;
  type: string;
}

const emptyPicker: AlbumPickerState = { open: false, albumId: '', newName: '' };
const SELECT_ALL_PER_PAGE = 200;

export default function CatalogContentPage() {
  const { server_id: serverId = '', storage_id: storageId = '' } = useParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<RequestParams>(() => defaultCatalogRequest());
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const selection = useSelection<SelectedFile>();
  const [picker, setPicker] = useState<AlbumPickerState>(emptyPicker);
  const [adding, setAdding] = useState(false);
  const [selectingAll, setSelectingAll] = useState(false);

  const catalogQuery = useQuery({
    queryKey: queryKeys.catalogContent(serverId, storageId, filter),
    queryFn: () => fetchCatalogContent(serverId, storageId, filter),
    enabled: Boolean(serverId && storageId),
  });

  const tagsQuery = useQuery({
    queryKey: queryKeys.tags(serverId),
    queryFn: () => fetchTags(serverId),
    enabled: Boolean(serverId),
  });

  const albumsQuery = useQuery({
    queryKey: queryKeys.albums(serverId),
    queryFn: () => fetchAlbums(serverId),
    enabled: picker.open && Boolean(serverId),
  });

  const imageFiles = useMemo(() => {
    if (!catalogQuery.data) return [];
    return (catalogQuery.data.files ?? []).filter((file) => isImageType(file.type));
  }, [catalogQuery.data]);

  const total = catalogQuery.data?.pagination.items ?? 0;
  const openLightbox = (file: FileObject) => {
    const index = imageFiles.findIndex((f) => f.id === file.id || f === file);
    if (index !== -1) setLightboxIndex(index);
  };

  const handleFilterChange = (next: RequestParams) => {
    selection.clear();
    setFilter(next);
  };

  const handleTagClick = (tag: string) => {
    const index = filter.tags.indexOf(tag);
    const nextTags = index === -1 ? [...filter.tags, tag] : filter.tags.filter((t) => t !== tag);
    selection.clear();
    setFilter((prev) => ({ ...prev, tags: nextTags, page: 1 }));
  };

  const invalidateContent = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.catalogContent(serverId, storageId, filter) });
    queryClient.invalidateQueries({ queryKey: queryKeys.tags(serverId) });
  };

  const toggleSelect = (file: FileObject) => {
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

  const submitToAlbum = async () => {
    if (selection.size === 0) return;
    setAdding(true);
    try {
      let albumId = picker.albumId;
      if (!albumId) {
        const album = await createAlbum({ server_id: serverId, name: picker.newName });
        albumId = album.id;
      }
      const items = selection.values.map((f) => ({ catalog_file_id: f.id, type: f.type }));
      const result = await addAlbumItems(albumId, items);
      setPicker(emptyPicker);
      selection.clear();
      queryClient.invalidateQueries({ queryKey: queryKeys.albums() });
      queryClient.invalidateQueries({ queryKey: queryKeys.albums(serverId) });
      showToast(`Добавлено ${result.added.length}, пропущено ${result.skipped.length}`, 'success');
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;
      showToast(errorMessageFromResponse(data) || 'Ошибка добавления в альбом', 'error');
    } finally {
      setAdding(false);
    }
  };

  if (!serverId || !storageId) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="warning">Не указаны сервер или хранилище.</Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <FilterPanel filter={filter} allTags={tagsQuery.data ?? []} onChange={handleFilterChange} />

      {catalogQuery.isSuccess && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 2 }}>
          <Button size="small" onClick={selectAll} disabled={selectingAll || total === 0}>
            {selectingAll ? 'Загрузка…' : `Выбрать все (${total})`}
          </Button>
          {selection.size > 0 && (
            <>
              <Typography variant="body2">Выбрано: {selection.size}</Typography>
              <Button
                variant="contained"
                size="small"
                disabled={selectingAll}
                onClick={() => setPicker({ ...emptyPicker, open: true })}
              >
                В альбом
              </Button>
              <Button size="small" onClick={selection.clear}>
                Сбросить
              </Button>
            </>
          )}
        </Box>
      )}

      {catalogQuery.isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      )}

      {catalogQuery.isError && (
        <Box sx={{ p: 2 }}>
          <Alert severity="error">
            {errorMessageFromResponse(
              axios.isAxiosError(catalogQuery.error) ? catalogQuery.error.response?.data : undefined,
            )}
          </Alert>
        </Box>
      )}

      {catalogQuery.isSuccess && (
        <>
          {catalogQuery.data.files.length === 0 ? (
            <EmptyState message="Ничего не найдено." />
          ) : (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              {catalogQuery.data.files.map((file) => (
                <FileCard
                  key={file.id ?? `${file.name ?? ''}`}
                  file={file}
                  server={serverId}
                  storage={storageId}
                  folderPath=""
                  allTags={tagsQuery.data ?? []}
                  onTagClick={handleTagClick}
                  onImageClick={openLightbox}
                  onChanged={invalidateContent}
                  selectable
                  selected={Boolean(file.id && selection.has(file.id))}
                  onSelectChange={() => toggleSelect(file)}
                />
              ))}
            </Box>
          )}

          <PaginationBar
            page={catalogQuery.data.pagination.page}
            totalItems={catalogQuery.data.pagination.items}
            perPage={catalogQuery.data.pagination.per_page || filter.per_page}
            onChange={(page) => setFilter((prev) => ({ ...prev, page }))}
          />
        </>
      )}

      {lightboxIndex !== null && (
        <Lightbox
          open={lightboxIndex !== null}
          files={imageFiles}
          index={lightboxIndex}
          server={serverId}
          storage={storageId}
          folderPath=""
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
        />
      )}

      {/* Диалог «В альбом» */}
      <Dialog open={picker.open} onClose={() => setPicker(emptyPicker)} maxWidth="xs" fullWidth>
        <DialogTitle>В альбом</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <FormControl fullWidth>
              <InputLabel id="album-picker-label">Альбом</InputLabel>
              <Select
                labelId="album-picker-label"
                label="Альбом"
                value={picker.albumId}
                onChange={(event) => setPicker((p) => ({ ...p, albumId: event.target.value }))}
              >
                <MenuItem value="">— создать новый —</MenuItem>
                {(albumsQuery.data ?? []).map((album) => (
                  <MenuItem key={album.id} value={album.id}>
                    {album.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {picker.albumId === '' && (
              <TextField
                label="Название нового альбома"
                value={picker.newName}
                onChange={(event) => setPicker((p) => ({ ...p, newName: event.target.value }))}
                fullWidth
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPicker(emptyPicker)}>Отмена</Button>
          <Button
            variant="contained"
            disabled={adding || (picker.albumId === '' && !picker.newName.trim())}
            onClick={submitToAlbum}
          >
            OK
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
