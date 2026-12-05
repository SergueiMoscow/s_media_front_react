import { FormControl, InputLabel, MenuItem, Select } from '@mui/material';
import type { UserBrief } from '../types/models';

interface ViewAsSelectProps {
  viewers: UserBrief[];
  value: number | null;
  onChange: (userId: number | null) => void;
}

/** Владелец: «смотреть как пользователь X» (только чтение, shared-users §6). */
export default function ViewAsSelect({ viewers, value, onChange }: ViewAsSelectProps) {
  if (viewers.length === 0) return null;
  return (
    <FormControl size="small" sx={{ minWidth: 180 }}>
      <InputLabel id="view-as-label">Смотреть как</InputLabel>
      <Select
        labelId="view-as-label"
        label="Смотреть как"
        value={value ?? ''}
        onChange={(event) => {
          const raw = event.target.value as number | '';
          onChange(raw === '' ? null : Number(raw));
        }}
      >
        <MenuItem value="">я</MenuItem>
        {viewers.map((user) => (
          <MenuItem key={user.id} value={user.id}>
            {user.username}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
