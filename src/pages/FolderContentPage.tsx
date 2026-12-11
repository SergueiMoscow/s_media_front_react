import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import {
  fetchFileAnnotations,
  fetchFolderContent,
  fetchServersContent,
  fetchTags,
  queryKeys,
  saveFileInfo,
} from '../api';
import { errorMessageFromResponse } from '../api/client';
import { runPool } from '../utils/concurrency';
import { useSelection } from '../hooks/useSelection';
import { isImageType, isVideoType, loadStoredMediaFilter, storeMediaFilter } from '../utils/media';
import type { FileObject, MediaFilterValue } from '../types/models';
import type { FileAnnotations } from '../types/places';
import FolderCard from '../components/FolderCard';
import FileCard from '../components/FileCard';
import MediaFilter from '../components/MediaFilter';
import FolderBreadcrumbs from '../components/FolderBreadcrumbs';
import PaginationBar from '../components/PaginationBar';
import Lightbox from '../components/Lightbox';
import PlacesPickerDialog from '../components/PlacesPickerDialog';
import DatePickerDialog from '../components/DatePickerDialog';
import EmptyState from '../components/EmptyState';
import ViewAsSelect from '../components/ViewAsSelect';
import { useStorageAccess } from '../hooks/useStorageAccess';
import { canAnnotate } from '../types/models';
import { LEVEL_LABELS, parseViewAs } from '../utils/sharing';
import { useToast } from '../components/ToastContext';

const PAGE_SIZE = 20;

interface SelectedStorageFile {
  name: string;
}

export default function FolderContentPage() {
  const params = useParams<{ server?: string; storage?: string; '*': string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const server = params.server ?? '';
  const storage = params.storage ?? '';
  // Договорённость каталога: путь папки без ведущего `/`.
  const folderPath = (params['*'] ?? '').replace(/^\/+/, '');
  const page = Number(searchParams.get('page') ?? '1');
  const mediaParam = searchParams.get('media');
  const media: MediaFilterValue =
    mediaParam === 'photo' || mediaParam === 'video' || mediaParam === 'all'
      ? mediaParam
      : loadStoredMediaFilter();

  const isSummary = !server || !storage;
  const storageAccess = useStorageAccess(server, storage);
  const viewAs = storageAccess.isOwner ? parseViewAs(searchParams.get('as')) : null;
  const readOnly = viewAs !== null;
  const editable = !readOnly && canAnnotate(storageAccess.access);

  const selection = useSelection<SelectedStorageFile>();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [selectingAll, setSelectingAll] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [placesOpen, setPlacesOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [applyingTag, setApplyingTag] = useState(false);
  const [tagProgress, setTagProgress] = useState<{ done: number; total: number } | null>(null);

  const serversContentQuery = useQuery({
    queryKey: queryKeys.serversContent,
    queryFn: fetchServersContent,
    enabled: isSummary,
  });

  const folderContentQuery = useQuery({
    queryKey: queryKeys.folderContent(server, storage, folderPath, page, viewAs, media),
    queryFn: () => fetchFolderContent(server, storage, folderPath, page, viewAs, media),
    enabled: !isSummary,
  });

  const tagsQuery = useQuery({
    queryKey: queryKeys.tags(server, viewAs),
    queryFn: () => fetchTags(server, viewAs),
    enabled: !isSummary && Boolean(server),
  });

  const annotationFilenames = useMemo(
    () =>
      (folderContentQuery.data?.results.files ?? [])
        .map((file) => file.name)
        .filter((name): name is string => Boolean(name)),
    [folderContentQuery.data],
  );
  const annotationsQuery = useQuery({
    queryKey: queryKeys.fileAnnotations(server, {
      storage_id: storage,
      folder_path: folderPath,
      filenames: annotationFilenames,
    }),
    queryFn: () =>
      fetchFileAnnotations(server, {
        storage_id: storage,
        folder_path: folderPath,
        filenames: annotationFilenames,
      }),
    enabled: !isSummary && Boolean(server) && annotationFilenames.length > 0,
    // Нет анализатора на сервере — просто не показываем индикацию.
    retry: (count, error) =>
      count < 1 && !(axios.isAxiosError(error) && error.response?.status === 404),
  });
  const annotationsByFilename = useMemo(() => {
    const map: Record<string, FileAnnotations> = {};
    for (const item of annotationsQuery.data ?? []) map[item.filename] = item;
    return map;
  }, [annotationsQuery.data]);

  // Смена папки/хранилища/сервера сбрасывает выбор.
  useEffect(() => {
    selection.clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server, storage, folderPath]);

  const invalidateContent = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.folderContent(server, storage, folderPath, page) });
    queryClient.invalidateQueries({ queryKey: queryKeys.tags(server) });
  };

  const mediaFiles = useMemo(() => {
    if (isSummary || !folderContentQuery.data) return [];
    return (folderContentQuery.data.results.files ?? []).filter(
      (file) => isImageType(file.type) || isVideoType(file.type),
    );
  }, [folderContentQuery.data, isSummary]);

  const openLightbox = (file: FileObject) => {
    const index = mediaFiles.findIndex((f) => f === file);
    if (index !== -1) setLightboxIndex(index);
  };

  const changePage = (newPage: number) => {
    const base = `/folder_content/${server}/${storage}`;
    const query = new URLSearchParams({ page: String(newPage) });
    if (viewAs) query.set('as', String(viewAs));
    if (media !== 'all') query.set('media', media);
    navigate(folderPath ? `${base}/${folderPath}?${query}` : `${base}?${query}`);
  };

  const changeViewAs = (userId: number | null) => {
    const next = new URLSearchParams();
    if (userId) next.set('as', String(userId));
    if (media !== 'all') next.set('media', media);
    setSearchParams(next);
  };

  const changeMedia = (value: MediaFilterValue) => {
    storeMediaFilter(value);
    const next = new URLSearchParams();
    if (viewAs) next.set('as', String(viewAs));
    if (value !== 'all') next.set('media', value);
    setSearchParams(next);
  };

  const rotateFile = async (file: FileObject, rotation: number) => {
    if (!file.name) return;
    try {
      await saveFileInfo(server, storage, {
        folder_path: folderPath,
        filename: file.name,
        rotation,
      });
      queryClient.invalidateQueries({ queryKey: ['folderContent', server, storage, folderPath] });
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;
      showToast(errorMessageFromResponse(data) || 'Ошибка поворота', 'error');
    }
  };

  const selectAll = async () => {
    const fileCount = folderContentQuery.data?.results.files_count.direct ?? 0;
    if (fileCount === 0) return;
    setSelectingAll(true);
    try {
      const pages = Math.ceil((folderContentQuery.data?.pagination.items ?? 0) / PAGE_SIZE);
      const collected: SelectedStorageFile[] = [];
      for (let p = 1; p <= pages; p++) {
        const res = await fetchFolderContent(server, storage, folderPath, p, viewAs, media);
        for (const file of res.results.files ?? []) {
          if (file.name) collected.push({ name: file.name });
        }
      }
      selection.setMany(collected.map((f) => [f.name, f] as [string, SelectedStorageFile]));
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;
      showToast(errorMessageFromResponse(data) || 'Ошибка загрузки', 'error');
    } finally {
      setSelectingAll(false);
    }
  };

  const applyTag = async () => {
    const tag = tagInput.trim();
    if (!tag || selection.size === 0) return;
    const files = selection.values;
    setApplyingTag(true);
    setTagProgress({ done: 0, total: files.length });
    let stoppedBy403 = false;
    try {
      const { ok, failed } = await runPool(
        files,
        4,
        async (file) => {
          await saveFileInfo(server, storage, {
            folder_path: folderPath,
            filename: file.name,
            add_tags: [tag],
            status: 'active',
          });
        },
        (done, total) => setTagProgress({ done, total }),
        (error) => {
          if (axios.isAxiosError(error) && error.response?.status === 403) {
            stoppedBy403 = true;
            return true;
          }
          return false;
        },
      );
      if (stoppedBy403) {
        showToast('Нет прав на разметку этого хранилища', 'error');
        setTagOpen(false);
        setTagInput('');
        return;
      }
      showToast(
        `Тег добавлен: ${ok.length}, ошибок: ${failed.length}`,
        failed.length === 0 ? 'success' : 'warning',
      );
      selection.clear();
      setTagOpen(false);
      setTagInput('');
      // Инвалидируем все страницы папки (по префиксу), а не только текущую.
      queryClient.invalidateQueries({ queryKey: ['folderContent', server, storage, folderPath] });
      queryClient.invalidateQueries({ queryKey: queryKeys.tags(server) });
    } finally {
      setApplyingTag(false);
      setTagProgress(null);
    }
  };

  if (isSummary) {
    const folders = serversContentQuery.data ?? [];
    return (
      <Box sx={{ p: 3 }}>
        <Typography variant="h5" gutterBottom>
          Хранилища
        </Typography>
        {serversContentQuery.isLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        )}
        {serversContentQuery.isError && (
          <Alert severity="error">
            {errorMessageFromResponse(
              axios.isAxiosError(serversContentQuery.error)
                ? serversContentQuery.error.response?.data
                : undefined,
            )}
          </Alert>
        )}
        {!serversContentQuery.isLoading && folders.length === 0 && (
          <EmptyState message="Нет хранилищ." />
        )}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          {folders.map((folder) => (
            <FolderCard key={`${folder.server_id}-${folder.storage_id}`} folder={folder} server="" storage="" />
          ))}
        </Box>
      </Box>
    );
  }

  if (folderContentQuery.isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (folderContentQuery.isError) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">
          {errorMessageFromResponse(
            axios.isAxiosError(folderContentQuery.error)
              ? folderContentQuery.error.response?.data
              : undefined,
          )}
        </Alert>
      </Box>
    );
  }

  const data = folderContentQuery.data;
  if (!data) return null;

  const folders = data.results.folders ?? [];
  const files = data.results.files ?? [];
  const storageName = data.results.storage_name ?? '';

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h5">
          Хранилище: {storageName}
          {storageAccess.ownerUsername && (
            <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
              от {storageAccess.ownerUsername} · {LEVEL_LABELS[storageAccess.access]}
            </Typography>
          )}
        </Typography>
        <FolderBreadcrumbs server={server} storage={storage} folderPath={folderPath} />
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 2 }}>
        <MediaFilter value={media} onChange={changeMedia} />
        {storageAccess.isOwner && (
          <ViewAsSelect viewers={storageAccess.viewers} value={viewAs} onChange={changeViewAs} />
        )}
        {editable && (
        <Button size="small" onClick={selectAll} disabled={selectingAll || data.results.files_count.direct === 0}>
          {selectingAll ? 'Загрузка…' : `Выбрать все файлы (${data.results.files_count.direct})`}
        </Button>
        )}
        {editable && selection.size > 0 && (
          <>
            <Typography variant="body2">Выбрано: {selection.size}</Typography>
            <Button
              variant="contained"
              size="small"
              disabled={selectingAll}
              onClick={() => setTagOpen(true)}
            >
              Добавить тег
            </Button>
            <Button
              variant="outlined"
              size="small"
              disabled={selectingAll}
              onClick={() => setPlacesOpen(true)}
            >
              Указать место
            </Button>
            <Button
              variant="outlined"
              size="small"
              disabled={selectingAll}
              onClick={() => setDateOpen(true)}
            >
              Указать дату
            </Button>
            <Button size="small" onClick={selection.clear}>
              Сбросить
            </Button>
          </>
        )}
      </Box>

      {folders.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 2 }}>
          {folders.map((folder) => (
            <FolderCard
              key={`${folder.server_id}-${folder.storage_id}-${folder.name}`}
              folder={folder}
              server={server}
              storage={storage}
              parentPath={folderPath}
            />
          ))}
        </Box>
      )}

      {files.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          {files.map((file) => (
            <FileCard
              key={`${file.name ?? ''}${file.id ?? ''}`}
              file={file}
              server={server}
              storage={storage}
              folderPath={folderPath}
              allTags={tagsQuery.data ?? []}
              onImageClick={openLightbox}
              onChanged={invalidateContent}
              access={storageAccess.access}
              readOnly={readOnly}
              selectable={editable}
              selected={Boolean(file.name && selection.has(file.name))}
              onSelectChange={() => file.name && selection.toggle(file.name, { name: file.name })}
              annotations={file.name ? annotationsByFilename[file.name] : undefined}
              onPlaceClick={(placeId) => navigate(`/places/${server}/${placeId}`)}
              onAnnotationsChanged={() =>
                queryClient.invalidateQueries({ queryKey: ['fileAnnotations', server] })
              }
            />
          ))}
        </Box>
      )}

      {folders.length === 0 && files.length === 0 && (
        <EmptyState message="Папка пуста." />
      )}

      <PaginationBar
        page={data.pagination.page}
        totalItems={data.pagination.items}
        perPage={PAGE_SIZE}
        onChange={changePage}
      />

      {lightboxIndex !== null && (
        <Lightbox
          open={lightboxIndex !== null}
          files={mediaFiles}
          index={lightboxIndex}
          server={server}
          storage={storage}
          folderPath={folderPath}
          onRotate={editable ? rotateFile : undefined}
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
        />
      )}

      {/* Диалог «Добавить тег» */}
      <Dialog open={tagOpen} onClose={() => setTagOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Добавить тег</DialogTitle>
        <DialogContent>
          <Autocomplete
            freeSolo
            options={tagsQuery.data ?? []}
            inputValue={tagInput}
            onInputChange={(_event, value) => setTagInput(value)}
            renderInput={(params) => (
              <TextField {...params} label="Тег" autoFocus sx={{ mt: 1 }} />
            )}
            fullWidth
          />
          {applyingTag && tagProgress && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {tagProgress.done} / {tagProgress.total}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTagOpen(false)}>Отмена</Button>
          <Button
            variant="contained"
            disabled={applyingTag || !tagInput.trim()}
            onClick={applyTag}
          >
            OK
          </Button>
        </DialogActions>
      </Dialog>

      {/* Диалог «Указать место» */}
      {placesOpen && (
        <PlacesPickerDialog
          serverId={server}
          selection={{
            storage_id: storage,
            folder_path: folderPath,
            filenames: selection.values.map((file) => file.name),
          }}
          count={selection.size}
          onClose={() => setPlacesOpen(false)}
          onDone={() => {
            setPlacesOpen(false);
            selection.clear();
            queryClient.invalidateQueries({ queryKey: ['folderContent', server, storage, folderPath] });
            queryClient.invalidateQueries({ queryKey: ['fileAnnotations', server] });
          }}
        />
      )}

      {/* Диалог «Указать дату» */}
      {dateOpen && (
        <DatePickerDialog
          serverId={server}
          selection={{
            storage_id: storage,
            folder_path: folderPath,
            filenames: selection.values.map((file) => file.name),
          }}
          count={selection.size}
          onClose={() => setDateOpen(false)}
          onDone={() => {
            setDateOpen(false);
            selection.clear();
            queryClient.invalidateQueries({ queryKey: ['fileAnnotations', server] });
          }}
        />
      )}
    </Box>
  );
}
