import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteAlias, fetchAliases, putAlias, queryKeys, renameTag } from '../api';
import { useToast } from './ToastContext';
import { sharingErrorMessage } from '../utils/sharing';

type Mode = 'self' | 'everywhere';

interface RenameNameDialogProps {
  serverId: string;
  /** Имя в моём отображении (может быть моим алиасом). */
  name: string;
  kind: 'tag' | 'person';
  /** Я — владелец узла (тогда только «везде»). */
  isOwner: boolean;
  onClose: () => void;
  onDone: () => void;
}

/**
 * Переименование тега или имени человека (shared-users §6):
 * - гость: «для себя» (личный алиас) или — для тега — «везде» (если он единственный автор);
 * - владелец: тег — «везде». Имена людей владелец меняет в диалогах лиц.
 */
export default function RenameNameDialog({
  serverId,
  name,
  kind,
  isOwner,
  onClose,
  onDone,
}: RenameNameDialogProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const canEverywhere = kind === 'tag';
  const [mode, setMode] = useState<Mode>(isOwner ? 'everywhere' : 'self');
  const [value, setValue] = useState(name);
  const [saving, setSaving] = useState(false);

  const aliasesQuery = useQuery({
    queryKey: queryKeys.aliases(serverId),
    queryFn: () => fetchAliases(serverId),
    enabled: !isOwner,
  });
  const existing = (aliasesQuery.data ?? []).find((a) => a.alias === name);
  const canonical = existing?.canonical ?? name;

  const trimmed = value.trim();
  const unchanged = trimmed === name;

  const handleSave = async () => {
    if (!trimmed || unchanged) return;
    setSaving(true);
    try {
      if (mode === 'self') {
        if (trimmed === canonical && existing) {
          await deleteAlias(existing.id);
        } else {
          await putAlias({ server_id: serverId, canonical, alias: trimmed });
        }
        queryClient.invalidateQueries({ queryKey: queryKeys.aliases(serverId) });
        showToast('Переименовано для вас', 'success');
      } else {
        const result = await renameTag(serverId, { old: name, new: trimmed });
        showToast(`Переименовано везде (${result.renamed})`, 'success');
      }
      onDone();
      onClose();
    } catch (error) {
      showToast(sharingErrorMessage(error, 'Ошибка переименования'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{kind === 'tag' ? 'Переименовать тег' : 'Переименовать человека'}</DialogTitle>
      <DialogContent>
        {existing && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Общее имя: «{existing.canonical}»
          </Typography>
        )}
        <TextField
          autoFocus
          fullWidth
          margin="dense"
          label="Новое имя"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') handleSave();
          }}
          slotProps={{ htmlInput: { maxLength: kind === 'tag' ? 30 : 200 } }}
        />
        {!isOwner && canEverywhere && (
          <RadioGroup value={mode} onChange={(event) => setMode(event.target.value as Mode)}>
            <FormControlLabel value="self" control={<Radio />} label="Для себя" />
            <FormControlLabel value="everywhere" control={<Radio />} label="Везде" />
          </RadioGroup>
        )}
        {mode === 'self' ? (
          <Alert severity="info" sx={{ mt: 1 }}>
            Новое имя увидите только вы. Чтобы вернуть общее, введите «{canonical}».
          </Alert>
        ) : (
          <Alert severity="info" sx={{ mt: 1 }}>
            Тег переименуется у всех пользователей хранилищ узла.
            {!isOwner && ' Можно только для тегов, которые ставили только вы.'}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">
          Отмена
        </Button>
        <Button
          onClick={handleSave}
          variant="contained"
          disabled={saving || !trimmed || unchanged}
        >
          Сохранить
        </Button>
      </DialogActions>
    </Dialog>
  );
}
