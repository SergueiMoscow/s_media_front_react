import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardActions,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { createAlbum, deleteAlbum, fetchAlbums, queryKeys } from '../api';
import { errorMessageFromResponse } from '../api/client';
import type { Album } from '../types/albums';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { useToast } from '../components/ToastContext';
import { serverLabel, useAccessibleServers } from '../hooks/useAccessibleServers';

interface CreateForm {
  open: boolean;
  server_id: string;
  name: string;
}

const emptyCreateForm: CreateForm = { open: false, server_id: '', name: '' };

export default function AlbumsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [createForm, setCreateForm] = useState<CreateForm>(emptyCreateForm);
  const [deleteTarget, setDeleteTarget] = useState<Album | null>(null);
  // «Альбомы пользователей» — альбомы гостей на моих узлах, только чтение (shared-users §3.7).
  const [tab, setTab] = useState<'mine' | 'shared'>('mine');
  const shared = tab === 'shared';

  const albumsQuery = useQuery({
    queryKey: queryKeys.albums(undefined, shared),
    queryFn: () => fetchAlbums(undefined, shared),
  });
  const { servers } = useAccessibleServers();

  const albums = albumsQuery.data ?? [];
  // Создавать альбом можно на своём узле или на чужом с уровнем «разметка».
  const creatableServers = servers.filter((s) => s.access !== 'view');

  const serverName = (serverId: string) => {
    const server = servers.find((s) => s.id === serverId);
    return server ? serverLabel(server) : serverId;
  };

  const handleError = (error: unknown, fallback: string) => {
    const data = axios.isAxiosError(error) ? error.response?.data : undefined;
    showToast(errorMessageFromResponse(data) || fallback, 'error');
  };

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['albums'] });
  };

  const submitCreate = async () => {
    try {
      await createAlbum({ server_id: createForm.server_id, name: createForm.name });
      setCreateForm(emptyCreateForm);
      refresh();
    } catch (error) {
      handleError(error, 'Ошибка создания альбома');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await deleteAlbum(target.id);
      refresh();
    } catch (error) {
      handleError(error, 'Ошибка удаления альбома');
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h5">Альбомы</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setCreateForm({ ...emptyCreateForm, open: true })}
        >
          Создать альбом
        </Button>
      </Box>

      <Tabs value={tab} onChange={(_event, value) => setTab(value)} sx={{ mb: 2 }}>
        <Tab value="mine" label="Мои" />
        <Tab value="shared" label="Альбомы пользователей" />
      </Tabs>

      {albumsQuery.isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      )}

      {albumsQuery.isError && (
        <Alert severity="error">
          {errorMessageFromResponse(
            axios.isAxiosError(albumsQuery.error) ? albumsQuery.error.response?.data : undefined,
          )}
        </Alert>
      )}

      {albumsQuery.isSuccess && albums.length === 0 && (
        <EmptyState
          message={
            shared
              ? 'Другие пользователи пока не создали альбомов на ваших узлах.'
              : 'Альбомов пока нет. Создайте первый альбом.'
          }
        />
      )}

      {albumsQuery.isSuccess && albums.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          {albums.map((album) => (
            <Card key={album.id} sx={{ width: 300 }}>
              <CardActionArea onClick={() => navigate(`/albums/${album.id}`)}>
                <CardContent>
                  <Typography variant="h6" sx={{ wordBreak: 'break-word' }}>
                    {album.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Узел: {serverName(album.server_id)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Файлов: {album.items_count}
                  </Typography>
                  {album.is_mine === false && album.owner_username && (
                    <Typography variant="body2" color="text.secondary">
                      Автор: {album.owner_username}
                    </Typography>
                  )}
                </CardContent>
              </CardActionArea>
              {album.is_mine !== false && (
              <CardActions sx={{ justifyContent: 'flex-end' }}>
                <IconButton
                  size="small"
                  color="error"
                  aria-label="Удалить альбом"
                  onClick={() => setDeleteTarget(album)}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </CardActions>
              )}
            </Card>
          ))}
        </Box>
      )}

      {/* Диалог создания альбома */}
      <Dialog open={createForm.open} onClose={() => setCreateForm(emptyCreateForm)} maxWidth="xs" fullWidth>
        <DialogTitle>Создать альбом</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <FormControl fullWidth>
              <InputLabel id="album-server-label">Сервер</InputLabel>
              <Select
                labelId="album-server-label"
                label="Сервер"
                value={createForm.server_id}
                onChange={(event) => setCreateForm((f) => ({ ...f, server_id: event.target.value }))}
              >
                {creatableServers.map((server) => (
                  <MenuItem key={server.id} value={server.id}>
                    {serverLabel(server)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Название альбома"
              required
              value={createForm.name}
              onChange={(event) => setCreateForm((f) => ({ ...f, name: event.target.value }))}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateForm(emptyCreateForm)}>Отмена</Button>
          <Button variant="contained" disabled={!createForm.server_id || !createForm.name.trim()} onClick={submitCreate}>
            OK
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Удалить альбом"
        message={`Удалить альбом «${deleteTarget?.name ?? ''}»? Все элементы и ссылки будут удалены.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}
