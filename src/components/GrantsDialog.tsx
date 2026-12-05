import { useState } from 'react';
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createGrant, deleteGrant, fetchGrants, queryKeys, updateGrant } from '../api';
import type { Grant } from '../types/models';
import { useToast } from './ToastContext';
import { LEVEL_LABELS, sharingErrorMessage } from '../utils/sharing';

interface GrantsDialogProps {
  serverId: string;
  storageId: string;
  storageName: string;
  onClose: () => void;
}

type Level = Grant['level'];

/** Владелец: кому открыто хранилище (shared-users §6). */
export default function GrantsDialog({
  serverId,
  storageId,
  storageName,
  onClose,
}: GrantsDialogProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [username, setUsername] = useState('');
  const [level, setLevel] = useState<Level>('annotate');
  const [busy, setBusy] = useState(false);

  const params = { server_id: serverId, storage_id: storageId };
  const grantsQuery = useQuery({
    queryKey: queryKeys.grants(params),
    queryFn: () => fetchGrants(params),
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['grants'] });

  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await action();
      invalidate();
      if (success) showToast(success, 'success');
      return true;
    } catch (error) {
      showToast(sharingErrorMessage(error), 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async () => {
    const name = username.trim();
    if (!name) return;
    const ok = await run(
      () => createGrant({ server_id: serverId, storage_id: storageId, username: name, level }),
      'Доступ выдан',
    );
    if (ok) setUsername('');
  };

  const grants = grantsQuery.data ?? [];

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Доступ к «{storageName}»</DialogTitle>
      <DialogContent>
        {grantsQuery.isLoading ? (
          <CircularProgress size={24} />
        ) : grants.length === 0 ? (
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Хранилище видите только вы.
          </Typography>
        ) : (
          <List dense>
            {grants.map((grant) => (
              <ListItem
                key={grant.id}
                secondaryAction={
                  <Tooltip title="Отозвать">
                    <IconButton
                      edge="end"
                      disabled={busy}
                      onClick={() => run(() => deleteGrant(grant.id), 'Доступ отозван')}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                }
              >
                <ListItemText primary={grant.grantee.username} />
                <Select
                  size="small"
                  value={grant.level}
                  disabled={busy}
                  onChange={(event) =>
                    run(() => updateGrant(grant.id, event.target.value as Level))
                  }
                  sx={{ mr: 4, minWidth: 130 }}
                >
                  <MenuItem value="view">{LEVEL_LABELS.view}</MenuItem>
                  <MenuItem value="annotate">{LEVEL_LABELS.annotate}</MenuItem>
                </Select>
              </ListItem>
            ))}
          </List>
        )}

        <Stack direction="row" spacing={1} sx={{ mt: 2, alignItems: 'center' }}>
          <TextField
            size="small"
            label="Имя пользователя"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') handleAdd();
            }}
            sx={{ flex: 1 }}
          />
          <Select
            size="small"
            value={level}
            onChange={(event) => setLevel(event.target.value as Level)}
            sx={{ minWidth: 130 }}
          >
            <MenuItem value="view">{LEVEL_LABELS.view}</MenuItem>
            <MenuItem value="annotate">{LEVEL_LABELS.annotate}</MenuItem>
          </Select>
          <Button variant="contained" onClick={handleAdd} disabled={busy || !username.trim()}>
            Выдать
          </Button>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          Просмотр — только смотреть. Разметка — ещё теги, описания, лица, альбомы.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Закрыть</Button>
      </DialogActions>
    </Dialog>
  );
}
