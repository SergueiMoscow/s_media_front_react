import { useState } from 'react';
import {
  Button,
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
import EditIcon from '@mui/icons-material/Edit';
import RenameNameDialog from './RenameNameDialog';
import AliasesDialog from './AliasesDialog';

interface TagsDialogProps {
  serverId: string;
  tags: string[];
  isOwner: boolean;
  onClose: () => void;
  onChanged: () => void;
}

/** Теги узла с переименованием: «везде» (владелец/автор) и «для себя» (гость). */
export default function TagsDialog({ serverId, tags, isOwner, onClose, onChanged }: TagsDialogProps) {
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [aliasesOpen, setAliasesOpen] = useState(false);

  return (
    <>
      <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
        <DialogTitle>Теги</DialogTitle>
        <DialogContent>
          {tags.length === 0 ? (
            <Typography color="text.secondary">Тегов нет.</Typography>
          ) : (
            <List dense>
              {tags.map((tag) => (
                <ListItem
                  key={tag}
                  secondaryAction={
                    <Tooltip title="Переименовать">
                      <IconButton edge="end" onClick={() => setRenameTarget(tag)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  }
                >
                  <ListItemText primary={tag} />
                </ListItem>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          {!isOwner && <Button onClick={() => setAliasesOpen(true)}>Мои переименования</Button>}
          <Button onClick={onClose}>Закрыть</Button>
        </DialogActions>
      </Dialog>

      {renameTarget !== null && (
        <RenameNameDialog
          serverId={serverId}
          name={renameTarget}
          kind="tag"
          isOwner={isOwner}
          onClose={() => setRenameTarget(null)}
          onDone={onChanged}
        />
      )}

      {aliasesOpen && (
        <AliasesDialog
          serverId={serverId}
          onClose={() => setAliasesOpen(false)}
          onChanged={onChanged}
        />
      )}
    </>
  );
}
