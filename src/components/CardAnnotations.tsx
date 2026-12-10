import { useState } from 'react';
import { Avatar, Box, Chip, CircularProgress, Tooltip } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAnalyzerFaceThumbnail, patchFace, queryKeys } from '../api';
import type { FaceRef, FileAnnotations } from '../types/places';
import { dedupePlaces, placeName } from '../types/places';
import { analyzerErrorMessage } from '../utils/analyzer';
import NameClusterDialog, { type AssignBody } from './NameClusterDialog';
import { useToast } from './ToastContext';

const MAX_FACES = 4;

interface CardAnnotationsProps {
  serverId: string;
  annotations: FileAnnotations;
  /** Можно ли называть лица (уровень annotate). */
  editable?: boolean;
  onPlaceClick?: (placeId: number) => void;
  /** После именования лица (перезапросить аннотации). */
  onChanged?: () => void;
}

/** Индикация анализатора на карточке: места (чипы) и люди (кружки-лица).
 * Безымянное лицо можно назвать — как в модуле «Лица». */
export default function CardAnnotations({
  serverId,
  annotations,
  editable = false,
  onPlaceClick,
  onChanged,
}: CardAnnotationsProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [namingFace, setNamingFace] = useState<FaceRef | null>(null);
  const [saving, setSaving] = useState(false);

  const places = dedupePlaces(annotations.places);
  const { faces, faces_count } = annotations;
  if (places.length === 0 && faces.length === 0) return null;
  // Безымянные лица — первыми: их есть смысл назвать.
  const ordered = [...faces].sort((a, b) => Number(a.person_id !== null) - Number(b.person_id !== null));
  const shown = ordered.slice(0, MAX_FACES);
  const extra = faces_count - shown.length;

  const submitName = async (body: AssignBody) => {
    if (!namingFace) return;
    setSaving(true);
    try {
      await patchFace(serverId, namingFace.id, { person_id: body.person_id, name: body.name });
      setNamingFace(null);
      showToast('Имя назначено', 'success');
      queryClient.invalidateQueries({ queryKey: ['people', serverId] });
      queryClient.invalidateQueries({ queryKey: ['clusters', serverId] });
      onChanged?.();
    } catch (error) {
      showToast(analyzerErrorMessage(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.5 }}>
      {places.map((place) => (
        <Chip
          key={place.place_id}
          size="small"
          label={placeName(place)}
          variant={place.source === 'manual' ? 'filled' : 'outlined'}
          onClick={onPlaceClick ? () => onPlaceClick(place.place_id) : undefined}
          sx={{ height: 20, fontSize: '0.7rem' }}
        />
      ))}
      {shown.map((face) => (
        <FaceAvatar
          key={face.id}
          serverId={serverId}
          face={face}
          onName={editable && face.person_id === null ? () => setNamingFace(face) : undefined}
        />
      ))}
      {extra > 0 && <Chip size="small" label={`+${extra}`} sx={{ height: 20, fontSize: '0.7rem' }} />}
      {namingFace && (
        <NameClusterDialog
          serverId={serverId}
          title="Назвать лицо"
          loading={saving}
          preview={
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 1 }}>
              <FaceAvatar serverId={serverId} face={namingFace} size={96} />
            </Box>
          }
          onSubmit={submitName}
          onClose={() => setNamingFace(null)}
        />
      )}
    </Box>
  );
}

interface FaceAvatarProps {
  serverId: string;
  face: FaceRef;
  size?: number;
  onName?: () => void;
}

function FaceAvatar({ serverId, face, size = 24, onName }: FaceAvatarProps) {
  const thumbQuery = useQuery({
    queryKey: queryKeys.analyzerFaceThumbnail(serverId, face.id),
    queryFn: () => fetchAnalyzerFaceThumbnail(serverId, face.id),
    enabled: face.has_crop,
    staleTime: 86_400_000,
  });
  const title = onName
    ? 'Без имени — нажмите, чтобы назвать'
    : face.person_name ?? (face.person_id ? 'без имени' : 'лицо');

  return (
    <Tooltip title={title}>
      <Avatar
        src={thumbQuery.data || undefined}
        alt={title}
        onClick={onName}
        sx={{
          width: size,
          height: size,
          fontSize: size > 40 ? '2rem' : '0.7rem',
          bgcolor: 'action.hover',
          cursor: onName ? 'pointer' : 'default',
          // Безымянное лицо, которое можно назвать, — пунктирная обводка.
          outline: onName ? '2px dashed' : 'none',
          outlineColor: 'warning.main',
          outlineOffset: 1,
        }}
      >
        {thumbQuery.isLoading ? <CircularProgress size={12} /> : (face.person_name?.[0] ?? '?')}
      </Avatar>
    </Tooltip>
  );
}
