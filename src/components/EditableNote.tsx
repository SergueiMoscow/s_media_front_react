import { useState } from 'react';
import { Box, Chip, IconButton, TextField, Tooltip } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';

interface EditableNoteProps {
  value: string;
  placeholder?: string;
  onSave: (value: string) => void;
  readOnly?: boolean;
  /** Описание личное — видно только мне (shared-users §4.4). */
  personal?: boolean;
}

/** Поле описания с кнопками «сохранить»/«отмена», появляющимися при фокусе. */
export default function EditableNote({
  value,
  placeholder = 'Заметки',
  onSave,
  readOnly = false,
  personal = false,
}: EditableNoteProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const save = () => {
    setEditing(false);
    if (draft !== value) {
      onSave(draft);
    }
  };

  const cancel = () => {
    setDraft(value);
    setEditing(false);
  };

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', width: '100%' }}>
      <TextField
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={() => setEditing(!readOnly)}
        placeholder={readOnly ? '' : placeholder}
        variant="standard"
        fullWidth
        size="small"
        slotProps={{ htmlInput: { 'aria-label': placeholder, readOnly } }}
      />
      {personal && !editing && (
        <Tooltip title="Ваше личное описание — другие видят общее">
          <Chip label="личное" size="small" variant="outlined" sx={{ ml: 0.5 }} />
        </Tooltip>
      )}
      {editing && (
        <>
          <IconButton size="small" color="success" onClick={save} aria-label="Сохранить">
            <CheckCircleIcon fontSize="small" />
          </IconButton>
          <IconButton size="small" color="error" onClick={cancel} aria-label="Отмена">
            <CancelIcon fontSize="small" />
          </IconButton>
        </>
      )}
    </Box>
  );
}
