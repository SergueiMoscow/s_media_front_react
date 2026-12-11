import { useCallback, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  IconButton,
  Switch,
  Tooltip,
  Typography,
} from '@mui/material';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import axios from 'axios';
import { saveFileInfo, type FileInfoPayload } from '../api';
import { errorMessageFromResponse } from '../api/client';
import { fileDate, formatDuration, formatSize, formatTakenDate } from '../utils/format';
import { fileUrl, isImageType, isVideoType, previewUrl } from '../utils/media';
import { canAnnotate, isOwnerAccess, type AccessLevel, type FileObject } from '../types/models';
import type { FileAnnotations } from '../types/places';
import CardAnnotations from './CardAnnotations';
import EditableNote from './EditableNote';
import TagMultiselect from './TagMultiselect';
import { useToast } from './ToastContext';

interface FileCardProps {
  file: FileObject;
  server: string;
  storage: string;
  folderPath?: string;
  allTags?: string[];
  onTagClick?: (tag: string) => void;
  onImageClick?: (file: FileObject) => void;
  onChanged?: () => void;
  selectable?: boolean;
  selected?: boolean;
  onSelectChange?: (selected: boolean) => void;
  /** Уровень доступа к хранилищу (нет — владелец). */
  access?: AccessLevel | null;
  /** «Смотреть как» — всё только для чтения. */
  readOnly?: boolean;
  /** Аннотации анализатора (места, люди, дата съёмки) для индикации. */
  annotations?: FileAnnotations;
  /** Клик по месту на карточке. */
  onPlaceClick?: (placeId: number) => void;
  /** Аннотации изменились (например, названо лицо). */
  onAnnotationsChanged?: () => void;
}

const DATE_SOURCE_LABELS: Record<string, string> = {
  manual: 'Дата съёмки (указана вручную)',
  exif: 'Дата съёмки (из фото)',
  filename: 'Дата съёмки (из имени файла)',
  folder: 'Дата съёмки (из имени папки)',
};

export default function FileCard({
  file,
  server,
  storage,
  folderPath = '',
  allTags = [],
  onTagClick,
  onImageClick,
  onChanged,
  selectable = false,
  selected = false,
  onSelectChange,
  access,
  readOnly = false,
  annotations,
  onPlaceClick,
  onAnnotationsChanged,
}: FileCardProps) {
  const editable = !readOnly && canAnnotate(access);
  const owner = !readOnly && isOwnerAccess(access);
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);

  const preview = previewUrl(server, storage, file, folderPath);
  const fullFileUrl = fileUrl(server, storage, file, folderPath);
  const image = isImageType(file.type);
  const video = isVideoType(file.type);
  const tags = file.tags ?? [];

  const save = useCallback(
    async (patch: { note?: string; tags?: string[]; is_public?: boolean }) => {
      let payload: FileInfoPayload;
      if (file.name) {
        payload = { folder_path: folderPath, filename: file.name, ...patch };
      } else if (file.id) {
        payload = { id: file.id, ...patch };
      } else {
        return;
      }
      setSaving(true);
      try {
        await saveFileInfo(server, storage, payload);
        onChanged?.();
      } catch (error) {
        const data = axios.isAxiosError(error) ? error.response?.data : undefined;
        showToast(errorMessageFromResponse(data), 'error');
      } finally {
        setSaving(false);
      }
    },
    [file.id, file.name, folderPath, onChanged, server, showToast, storage],
  );

  const handleRemoveFromCatalog = async () => {
    if (!file.id) return;
    setSaving(true);
    try {
      await saveFileInfo(server, storage, { id: file.id, status: 'inactive' });
      onChanged?.();
      showToast('Файл убран из каталога', 'success');
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;
      showToast(errorMessageFromResponse(data), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card sx={{ width: 300, display: 'flex', flexDirection: 'column' }}>
      <Box
        sx={{
          position: 'relative',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          bgcolor: 'action.hover',
          minHeight: 180,
        }}
      >
        {selectable && (
          <Checkbox
            checked={selected}
            onChange={(event) => onSelectChange?.(event.target.checked)}
            onClick={(event) => event.stopPropagation()}
            sx={{ position: 'absolute', top: 4, left: 4, zIndex: 1 }}
            aria-label="Выбрать файл"
          />
        )}
        {image && (
          <img
            src={preview}
            alt={file.name ?? file.note ?? ''}
            loading="lazy"
            style={{ maxWidth: '100%', maxHeight: 220, cursor: onImageClick ? 'pointer' : 'default' }}
            onClick={() => onImageClick?.(file)}
          />
        )}
        {video && (
          <video
            controls
            loop
            preload="none"
            poster={preview}
            src={fullFileUrl}
            style={{ maxWidth: '100%', maxHeight: 220 }}
          />
        )}
        {!image && !video && (
          <Typography variant="body2" color="text.secondary">
            {file.name ?? file.type}
          </Typography>
        )}
      </Box>

      <CardContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 1, flexGrow: 1 }}>
        <EditableNote
          value={file.note ?? ''}
          placeholder="Заметки"
          onSave={(note) => save({ note })}
          readOnly={!editable}
          personal={Boolean(file.note_is_personal)}
        />

        {file.name && (
          <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
            {file.name}
          </Typography>
        )}

        <TagMultiselect
          value={tags}
          options={allTags}
          onChange={(newTags) => save({ tags: newTags })}
          onTagClick={onTagClick}
          placeholder="Теги"
          readOnly={!editable}
        />

        {annotations && (
          <CardAnnotations
            serverId={server}
            annotations={annotations}
            editable={editable}
            onPlaceClick={onPlaceClick}
            onChanged={onAnnotationsChanged}
          />
        )}

        {owner && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={Boolean(file.is_public)}
                disabled={saving}
                onChange={(event) => save({ is_public: event.target.checked })}
              />
            }
            label="public"
          />
          {file.id && (
            <Tooltip title="Убрать из каталога">
              <IconButton
                size="small"
                disabled={saving}
                onClick={handleRemoveFromCatalog}
              >
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
        )}

        <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'text.secondary' }}>
          <span>
            {file.type} - {formatSize(file.size)}
            {video && file.duration != null && ` · ${formatDuration(file.duration)}`}
          </span>
          {annotations?.date ? (
            <Tooltip title={DATE_SOURCE_LABELS[annotations.date.source] ?? 'Дата съёмки'}>
              <span>{formatTakenDate(annotations.date)}</span>
            </Tooltip>
          ) : (
            <Tooltip title="Дата файла">
              <span>{fileDate(file)}</span>
            </Tooltip>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
