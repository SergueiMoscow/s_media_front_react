import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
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
import { deleteAlbumItem, fetchAlbumItems, fetchAlbums, queryKeys, updateAlbum } from '../api';
import { errorMessageFromResponse } from '../api/client';
import type { AlbumItem } from '../types/albums';
import type { FileObject } from '../types/models';
import { catalogFileUrl, catalogPreviewUrl, isImageType, isVideoType } from '../utils/media';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Lightbox from '../components/Lightbox';
import AlbumAddFilesDialog from '../components/AlbumAddFilesDialog';
import AlbumShareDialog from '../components/AlbumShareDialog';
import { useToast } from '../components/ToastContext';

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

  const albumsQuery = useQuery({ queryKey: queryKeys.albums(), queryFn: () => fetchAlbums() });
  const album = albumsQuery.data?.find((a) => a.id === albumId);

  const itemsQuery = useQuery({
    queryKey: queryKeys.albumItems(albumId),
    queryFn: () => fetchAlbumItems(albumId),
    enabled: Boolean(albumId),
  });

  const items = itemsQuery.data ?? [];

  const imageItems = useMemo(() => items.filter((i) => isImageType(i.type ?? '')), [items]);
  const imageFiles: FileObject[] = useMemo(
    () =>
      imageItems.map((i) => ({ id: i.catalog_file_id, type: i.type ?? '', name: null, size: 0 })),
    [imageItems],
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
      queryClient.invalidateQueries({ queryKey: queryKeys.albums() });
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
    if (isVideoType(item.type ?? '')) {
      window.open(catalogFileUrl(album!.server_id, item.catalog_file_id), '_blank', 'noopener');
      return;
    }
    if (isImageType(item.type ?? '')) {
      const index = imageItems.findIndex((i) => i.id === item.id);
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
    <Box sx={{ p: 3 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2 }}>
        <IconButton onClick={() => navigate('/albums')} aria-label="Назад к альбомам">
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h5" sx={{ flexGrow: 1, wordBreak: 'break-word' }}>
          {album.name}
        </Typography>
        <IconButton onClick={openRename} aria-label="Переименовать">
          <EditIcon />
        </IconButton>
        <Button variant="outlined" startIcon={<AddIcon />} onClick={() => setAddFilesOpen(true)}>
          Добавить файлы
        </Button>
        <Button variant="contained" startIcon={<ShareIcon />} onClick={() => setShareOpen(true)}>
          Поделиться
        </Button>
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

      {itemsQuery.isSuccess && items.length === 0 && (
        <EmptyState message="В альбоме пока нет файлов." />
      )}

      {itemsQuery.isSuccess && items.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          {items.map((item) => {
            const image = isImageType(item.type ?? '');
            const video = isVideoType(item.type ?? '');
            return (
              <Card key={item.id} sx={{ width: 180, position: 'relative' }}>
                <IconButton
                  size="small"
                  color="error"
                  aria-label="Удалить элемент"
                  onClick={() => setDeleteTarget(item)}
                  sx={{ position: 'absolute', top: 4, right: 4, zIndex: 1 }}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    bgcolor: 'action.hover',
                    height: 150,
                    cursor: 'pointer',
                    position: 'relative',
                  }}
                  onClick={() => openItem(item)}
                >
                  {image || video ? (
                    <img
                      src={catalogPreviewUrl(album.server_id, item.catalog_file_id)}
                      alt=""
                      loading="lazy"
                      style={{ maxWidth: '100%', maxHeight: 150, objectFit: 'contain' }}
                    />
                  ) : (
                    <Typography variant="caption" color="text.secondary">
                      {item.type ?? 'файл'}
                    </Typography>
                  )}
                  {video && (
                    <PlayCircleOutlinedIcon
                      sx={{ position: 'absolute', color: 'rgba(255,255,255,0.9)', fontSize: 40 }}
                    />
                  )}
                </Box>
                <CardContent sx={{ py: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">
                    {item.type ?? 'файл'}
                  </Typography>
                </CardContent>
              </Card>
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
        onAdded={(added, skipped) => {
          queryClient.invalidateQueries({ queryKey: queryKeys.albumItems(albumId) });
          queryClient.invalidateQueries({ queryKey: queryKeys.albums() });
          showToast(`Добавлено ${added}, пропущено ${skipped}`, 'success');
        }}
      />

      <AlbumShareDialog open={shareOpen} albumId={albumId} onClose={() => setShareOpen(false)} />

      {lightboxIndex !== null && (
        <Lightbox
          open={lightboxIndex !== null}
          files={imageFiles}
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
