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
  Tooltip,
  Typography,
} from '@mui/material';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteAlias, fetchAliases, queryKeys } from '../api';
import { useToast } from './ToastContext';
import { sharingErrorMessage } from '../utils/sharing';

interface AliasesDialogProps {
  serverId: string;
  onClose: () => void;
  onChanged: () => void;
}

/** Мои личные переименования тегов и людей на чужом узле, со сбросом (shared-users §6). */
export default function AliasesDialog({ serverId, onClose, onChanged }: AliasesDialogProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const aliasesQuery = useQuery({
    queryKey: queryKeys.aliases(serverId),
    queryFn: () => fetchAliases(serverId),
  });

  const handleReset = async (id: number) => {
    try {
      await deleteAlias(id);
      queryClient.invalidateQueries({ queryKey: queryKeys.aliases(serverId) });
      onChanged();
    } catch (error) {
      showToast(sharingErrorMessage(error), 'error');
    }
  };

  const aliases = aliasesQuery.data ?? [];

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Мои переименования</DialogTitle>
      <DialogContent>
        {aliasesQuery.isLoading ? (
          <CircularProgress size={24} />
        ) : aliases.length === 0 ? (
          <Typography color="text.secondary">Переименований нет.</Typography>
        ) : (
          <List dense>
            {aliases.map((alias) => (
              <ListItem
                key={alias.id}
                secondaryAction={
                  <Tooltip title="Вернуть общее имя">
                    <IconButton edge="end" onClick={() => handleReset(alias.id)}>
                      <RestartAltIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                }
              >
                <ListItemText primary={alias.alias} secondary={`общее: ${alias.canonical}`} />
              </ListItem>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Закрыть</Button>
      </DialogActions>
    </Dialog>
  );
}
