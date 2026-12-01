import { useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import BlockIcon from '@mui/icons-material/Block';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { createShareLink, fetchShareLinks, queryKeys, revokeShareLink } from '../api';
import { errorMessageFromResponse } from '../api/client';
import { formatDate } from '../utils/format';
import { useToast } from './ToastContext';

interface AlbumShareDialogProps {
  open: boolean;
  albumId: string;
  onClose: () => void;
}

const shareUrl = (token: string) => `${window.location.origin}/s/${token}`;

/** Диалог «Поделиться»: создание/копирование/отзыв share-ссылок. */
export default function AlbumShareDialog({ open, albumId, onClose }: AlbumShareDialogProps) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [expiresAt, setExpiresAt] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdToken, setCreatedToken] = useState<string | null>(null);

  const linksQuery = useQuery({
    queryKey: queryKeys.shareLinks(albumId),
    queryFn: () => fetchShareLinks(albumId),
    enabled: open && Boolean(albumId),
  });

  const links = linksQuery.data ?? [];

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Ссылка скопирована', 'success');
    } catch {
      showToast('Не удалось скопировать', 'error');
    }
  };

  const handleCreate = async () => {
    setCreating(true);
    try {
      const expiresIso = expiresAt ? new Date(expiresAt).toISOString() : null;
      const link = await createShareLink(albumId, { expires_at: expiresIso });
      setCreatedToken(link.token);
      setExpiresAt('');
      queryClient.invalidateQueries({ queryKey: queryKeys.shareLinks(albumId) });
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;
      showToast(errorMessageFromResponse(data) || 'Ошибка создания ссылки', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (token: string) => {
    try {
      await revokeShareLink(albumId, token);
      queryClient.invalidateQueries({ queryKey: queryKeys.shareLinks(albumId) });
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;
      showToast(errorMessageFromResponse(data) || 'Ошибка отзыва ссылки', 'error');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Поделиться</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <TextField
              label="Срок действия (необязательно)"
              type="datetime-local"
              value={expiresAt}
              onChange={(event) => setExpiresAt(event.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
            />
            <Button variant="contained" onClick={handleCreate} disabled={creating}>
              Создать
            </Button>
          </Stack>

          {createdToken && (
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <TextField
                label="Ссылка"
                value={shareUrl(createdToken)}
                slotProps={{ input: { readOnly: true } }}
                fullWidth
              />
              <Tooltip title="Копировать">
                <IconButton onClick={() => copy(shareUrl(createdToken))} aria-label="Копировать ссылку">
                  <ContentCopyIcon />
                </IconButton>
              </Tooltip>
            </Stack>
          )}

          <Divider />

          <Typography variant="subtitle2">Существующие ссылки</Typography>

          {linksQuery.isLoading && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
              <CircularProgress size={20} />
            </Box>
          )}

          {linksQuery.isSuccess && links.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              Ссылок ещё нет.
            </Typography>
          )}

          {links.map((link) => {
            const revoked = Boolean(link.revoked_at);
            return (
              <Stack
                key={link.token}
                direction="row"
                spacing={1}
                sx={{ alignItems: 'center', opacity: revoked ? 0.5 : 1 }}
              >
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                    /s/{link.token}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Создана: {formatDate(link.created_at)}
                    {link.expires_at && ` · до ${formatDate(link.expires_at)}`}
                    {revoked && ' · отозвана'}
                  </Typography>
                </Box>
                <Tooltip title="Копировать">
                  <IconButton size="small" onClick={() => copy(shareUrl(link.token))} aria-label="Копировать ссылку">
                    <ContentCopyIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                {!revoked && (
                  <Tooltip title="Отозвать">
                    <IconButton size="small" color="error" onClick={() => handleRevoke(link.token)} aria-label="Отозвать ссылку">
                      <BlockIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                )}
              </Stack>
            );
          })}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Закрыть</Button>
      </DialogActions>
    </Dialog>
  );
}
