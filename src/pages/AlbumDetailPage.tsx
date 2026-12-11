import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import ShareIcon from '@mui/icons-material/Share';
import PlayCircleOutlinedIcon from '@mui/icons-material/PlayCircleOutlined';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { deleteAlbumItem, fetchAlbum, fetchAlbumItems, queryKeys, updateAlbum } from '../api';
import { errorMessageFromResponse } from '../api/client';
import type { AlbumItem } from '../types/albums';
import { useAlbumFilter } from '../hooks/useAlbumFilter';
import type { FileObject, MediaFilterValue } from '../types/models';
import { formatDuration } from '../utils/format';
import { catalogPreviewUrl, isImageType, isVideoType } from '../utils/media';
import MediaFilter from '../components/MediaFilter';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Lightbox from '../components/Lightbox';
import AlbumAddFilesDialog from '../components/AlbumAddFilesDialog';
import AlbumShareDialog from '../components/AlbumShareDialog';
import { useToast } from '../components/ToastContext';

const GRID_COLUMNS = {
  gridTemplateColumns: 'repeat(2, 1fr)',
  '@media (min-width: 400px)': { gridTemplateColumns: 'repeat(3, 1fr)' },
  '@media (min-width: 600px)': { gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' },
};

export default function AlbumDetailPage() {
  const { album_id: albumId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameName, setRenameName] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AlbumItem | null>(null);
  const [addFilesOpen, setAddFilesOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const albumsQuery = useQuery({
    queryKey: queryKeys.album(albumId),
    queryFn: () => fetchAlbum(albumId),
    enabled: Boolean(albumId),
  });
  const album = albumsQuery.data;
  // Альбом гостя на моём узле — только чтение (shared-users §3.7).
  const canEdit = album?.is_mine !== false;

  const itemsQuery = useQuery({
    queryKey: queryKeys.albumItems(albumId),
    queryFn: () => fetchAlbumItems(albumId),
    enabled: Boolean(albumId),
  });

  const items = itemsQuery.data ?? [];

  const { query, setQuery, selectedTags, toggleTag, allTags, filtered } = useAlbumFilter(items);
  const [media, setMedia] = useState<MediaFilterValue>('all');
  const filterActive = query.trim() !== '' || selectedTags.length > 0 || media !== 'all';

  const visibleItems = useMemo(
    () =>
      filtered.filter((i) => {
        if (media === 'photo') return isImageType(i.type ?? '');
        if (media === 'video') return isVideoType(i.type ?? '');
        return true;
      }),
    [filtered, media],
  );

  const mediaItems = useMemo(
    () => visibleItems.filter((i) => isImageType(i.type ?? '') || isVideoType(i.type ?? '')),
    [visibleItems],
  );
  const mediaFiles: FileObject[] = useMemo(
    () =>
      mediaItems.map((i) => ({
        id: i.catalog_file_id,
        type: i.type ?? '',
        name: null,
        note: i.note,
        size: 0,
        duration: i.duration,
      })),
    [mediaItems],
  );

  const handleError = (error: unknown, fallback: string) => {
    const data = axios.isAxiosError(error) ? error.response?.data : undefined;
    showToast(errorMessageFromResponse(data) || fallback, 'error');
  };

  const openRename = () => {
    if (album) {
      setRenameName(album.name);
      setRenameOpen(true);
    }
  };

  const submitRename = async () => {
    try {
      await updateAlbum(albumId, { name: renameName });
      setRenameOpen(false);
      queryClient.invalidateQueries({ queryKey: ['albums'] });
    } catch (error) {
      handleError(error, 'Ошибка переименования');
    }
  };

  const confirmDeleteItem = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await deleteAlbumItem(albumId, target.id);
      queryClient.invalidateQueries({ queryKey: queryKeys.albumItems(albumId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.albums() });
    } catch (error) {
      handleError(error, 'Ошибка удаления элемента');
    }
  };

  const openItem = (item: AlbumItem) => {
    if (isImageType(item.type ?? '') || isVideoType(item.type ?? '')) {
      const index = mediaItems.findIndex((i) => i.id === item.id);
      if (index !== -1) setLightboxIndex(index);
    }
  };

  if (albumsQuery.isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!album) {
    return (
      <Box sx={{ p: 3 }}>
        <EmptyState message="Альбом не найден." />
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 0.5, sm: 3 } }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2 }}>
        <IconButton onClick={() => navigate('/albums')} aria-label="Назад к альбомам">
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h5" sx={{ flexGrow: 1, wordBreak: 'break-word', fontSize: { xs: '1.2rem', sm: '1.5rem' } }}>
          {album.name}
          {!canEdit && album.owner_username && (
            <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
              автор: {album.owner_username}
            </Typography>
          )}
        </Typography>
        {canEdit && (
        <>
        <IconButton onClick={openRename} aria-label="Переименовать">
          <EditIcon />
        </IconButton>

        <Button
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={() => setAddFilesOpen(true)}
          sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
        >
          Добавить файлы
        </Button>
        <IconButton
          onClick={() => setAddFilesOpen(true)}
          aria-label="Добавить файлы"
          sx={{ display: { xs: 'inline-flex', sm: 'none' } }}
        >
          <AddIcon />
        </IconButton>

        <Button
          variant="contained"
          startIcon={<ShareIcon />}
          onClick={() => setShareOpen(true)}
          sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
        >
          Поделиться
        </Button>
        <IconButton
          onClick={() => setShareOpen(true)}
          aria-label="Поделиться"
          sx={{ display: { xs: 'inline-flex', sm: 'none' } }}
        >
          <ShareIcon />
        </IconButton>
        </>
        )}
      </Stack>

      {itemsQuery.isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      )}

      {itemsQuery.isError && (
        <Alert severity="error">
          {errorMessageFromResponse(
            axios.isAxiosError(itemsQuery.error) ? itemsQuery.error.response?.data : undefined,
          )}
        </Alert>
      )}

      {itemsQuery.isSuccess && items.length > 0 && (
        <Stack spacing={1.5} sx={{ mb: 2 }}>
          <TextField
            size="small"
            fullWidth
            placeholder="Поиск по описанию…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <MediaFilter value={media} onChange={setMedia} />
          {allTags.length > 0 && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {allTags.map((tag) => {
                const selected = selectedTags.includes(tag);
                return (
                  <Chip
                    key={tag}
                    label={tag}
                    size="small"
                    color={selected ? 'primary' : 'default'}
                    variant={selected ? 'filled' : 'outlined'}
                    onClick={() => toggleTag(tag)}
                  />
                );
              })}
            </Box>
          )}
        </Stack>
      )}

      {itemsQuery.isSuccess && visibleItems.length === 0 && (
        <EmptyState
          message={
            items.length === 0 && !filterActive ? 'В альбоме пока нет файлов.' : 'Ничего не найдено.'
          }
        />
      )}

      {itemsQuery.isSuccess && visibleItems.length > 0 && (
        <Box sx={{ display: 'grid', gap: { xs: 0.5, sm: 2 }, ...GRID_COLUMNS }}>
          {visibleItems.map((item) => {
            const image = isImageType(item.type ?? '');
            const video = isVideoType(item.type ?? '');
            return (
              <Box key={item.id}>
                <Box
                  sx={{
                    position: 'relative',
                    aspectRatio: '1',
                    overflow: 'hidden',
                    bgcolor: 'action.hover',
                    borderRadius: 1,
                  }}
                >
                  <Box
                    onClick={() => openItem(item)}
                    sx={{ width: '100%', height: '100%', cursor: 'pointer', position: 'relative' }}
                  >
                    {image || video ? (
                      <img
                        src={catalogPreviewUrl(album.server_id, item.catalog_file_id)}
                        alt=""
                        loading="lazy"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    ) : (
                      <Box
                        sx={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Typography variant="caption" color="text.secondary">
                          {item.type ?? 'файл'}
                        </Typography>
                      </Box>
                    )}
                    {video && (
                      <PlayCircleOutlinedIcon
                        sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'rgba(255,255,255,0.9)', fontSize: 40 }}
                      />
                    )}
                  </Box>
                  {canEdit && (
                  <IconButton
                    size="small"
                    aria-label="Удалить элемент"
                    onClick={() => setDeleteTarget(item)}
                    sx={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      zIndex: 2,
                      color: '#fff',
                      bgcolor: 'rgba(0,0,0,0.4)',
                      '&:hover': { bgcolor: 'rgba(0,0,0,0.6)' },
                    }}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                  )}
                </Box>
                <Box sx={{ mt: 0.25, px: 0.25 }}>
                  {video && item.duration != null && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      {formatDuration(item.duration)}
                    </Typography>
                  )}
                  {item.note && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        display: 'block',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.note}
                    </Typography>
                  )}
                  {item.tags.length > 0 && (
                    <Box
                      sx={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 0.5,
                        mt: item.note ? 0.25 : 0,
                      }}
                    >
                      {item.tags.map((tag) => (
                        <Chip key={tag} label={tag} size="small" onClick={() => toggleTag(tag)} />
                      ))}
                    </Box>
                  )}
                </Box>
              </Box>
            );
          })}
        </Box>
      )}

      {/* Переименование */}
      <Dialog open={renameOpen} onClose={() => setRenameOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Переименовать альбом</DialogTitle>
        <DialogContent>
          <TextField
            label="Название"
            value={renameName}
            onChange={(event) => setRenameName(event.target.value)}
            fullWidth
            autoFocus
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRenameOpen(false)}>Отмена</Button>
          <Button variant="contained" disabled={!renameName.trim()} onClick={submitRename}>
            OK
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Удалить элемент"
        message="Удалить файл из альбома?"
        onConfirm={confirmDeleteItem}
        onCancel={() => setDeleteTarget(null)}
      />

      <AlbumAddFilesDialog
        open={addFilesOpen}
        albumId={albumId}
        serverId={album.server_id}
        onClose={() => setAddFilesOpen(false)}
        onAdded={(added, skipped, rejected) => {
          queryClient.invalidateQueries({ queryKey: queryKeys.albumItems(albumId) });
          queryClient.invalidateQueries({ queryKey: ['albums'] });
          showToast(
            `Добавлено ${added}, пропущено ${skipped}` +
              (rejected ? `, недоступно автору альбома ${rejected}` : ''),
            rejected ? 'warning' : 'success',
          );
        }}
      />

      <AlbumShareDialog open={shareOpen} albumId={albumId} onClose={() => setShareOpen(false)} />

      {lightboxIndex !== null && (
        <Lightbox
          open={lightboxIndex !== null}
          files={mediaFiles}
          index={lightboxIndex}
          server={album.server_id}
          storage=""
          folderPath=""
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
        />
      )}
    </Box>
  );
}
