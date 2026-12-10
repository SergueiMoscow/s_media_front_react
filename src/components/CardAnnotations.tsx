import { Avatar, Box, Chip, CircularProgress, Tooltip } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchAnalyzerFaceThumbnail, queryKeys } from '../api';
import type { FaceRef, FileAnnotations } from '../types/places';
import { placeName } from '../types/places';

const MAX_FACES = 4;

interface CardAnnotationsProps {
  serverId: string;
  annotations: FileAnnotations;
  onPlaceClick?: (placeId: number) => void;
}

/** Индикация анализатора на карточке: места (чипы) и люди (кружки-лица). */
export default function CardAnnotations({
  serverId,
  annotations,
  onPlaceClick,
}: CardAnnotationsProps) {
  const { places, faces, faces_count } = annotations;
  if (places.length === 0 && faces.length === 0) return null;
  const shown = faces.slice(0, MAX_FACES);
  const extra = faces_count - shown.length;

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
        <FaceAvatar key={face.id} serverId={serverId} face={face} />
      ))}
      {extra > 0 && <Chip size="small" label={`+${extra}`} sx={{ height: 20, fontSize: '0.7rem' }} />}
    </Box>
  );
}

function FaceAvatar({ serverId, face }: { serverId: string; face: FaceRef }) {
  const thumbQuery = useQuery({
    queryKey: queryKeys.analyzerFaceThumbnail(serverId, face.id),
    queryFn: () => fetchAnalyzerFaceThumbnail(serverId, face.id),
    staleTime: 86_400_000,
  });
  const title = face.person_name ?? (face.person_id ? 'без имени' : 'лицо');

  return (
    <Tooltip title={title}>
      <Avatar
        src={thumbQuery.data || undefined}
        alt={title}
        sx={{ width: 24, height: 24, fontSize: '0.7rem', bgcolor: 'action.hover' }}
      >
        {thumbQuery.isLoading ? <CircularProgress size={12} /> : (face.person_name?.[0] ?? '?')}
      </Avatar>
    </Tooltip>
  );
}
