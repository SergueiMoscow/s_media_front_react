import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import type { MediaFilterValue } from '../types/models';

interface MediaFilterProps {
  value: MediaFilterValue;
  onChange: (value: MediaFilterValue) => void;
}

/** Фильтр листинга: всё медиа / только фото / только видео. */
export default function MediaFilter({ value, onChange }: MediaFilterProps) {
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={value}
      onChange={(_event, next) => {
        if (next !== null) onChange(next as MediaFilterValue);
      }}
      aria-label="Фильтр по типу медиа"
    >
      <ToggleButton value="all">Всё</ToggleButton>
      <ToggleButton value="photo">Фото</ToggleButton>
      <ToggleButton value="video">Видео</ToggleButton>
    </ToggleButtonGroup>
  );
}
