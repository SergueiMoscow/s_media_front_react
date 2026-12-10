import { useState } from 'react';
import { Box, Chip, IconButton, Tooltip } from '@mui/material';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import EditLocationAltOutlinedIcon from '@mui/icons-material/EditLocationAltOutlined';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { fetchCatalogFilePlaces, queryKeys } from '../api';
import { dedupePlaces, placeName } from '../types/places';
import PlacesPickerDialog from './PlacesPickerDialog';

interface FilePlacesBarProps {
  serverId: string;
  catalogFileId: string;
  editable: boolean;
  /** Клик по месту (например, переход на страницу места). */
  onPlaceClick?: (placeId: number) => void;
}

/** Места файла каталога (страна → регион → город) и «Указать место». */
export default function FilePlacesBar({
  serverId,
  catalogFileId,
  editable,
  onPlaceClick,
}: FilePlacesBarProps) {
  const queryClient = useQueryClient();
  const [pickerOpen, setPickerOpen] = useState(false);

  const placesQuery = useQuery({
    queryKey: queryKeys.catalogFilePlaces(serverId, catalogFileId),
    queryFn: () => fetchCatalogFilePlaces(serverId, catalogFileId),
    // Нет анализатора или файл ему не известен — просто не показываем места.
    retry: (count, error) =>
      count < 1 && !(axios.isAxiosError(error) && error.response?.status === 404),
  });

  const items = dedupePlaces(placesQuery.data?.items ?? []);
  if (placesQuery.isError || (items.length === 0 && !editable)) return null;

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap', justifyContent: 'center' }}>
      {items.length > 0 && <PlaceOutlinedIcon fontSize="small" sx={{ color: '#fff' }} />}
      {items.map((place) => (
        <Chip
          key={place.place_id}
          size="small"
          label={placeName(place)}
          variant={place.source === 'manual' ? 'filled' : 'outlined'}
          onClick={onPlaceClick ? () => onPlaceClick(place.place_id) : undefined}
          sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.6)', bgcolor: place.source === 'manual' ? 'rgba(255,255,255,0.2)' : undefined }}
        />
      ))}
      {editable && (
        <Tooltip title={items.length ? 'Изменить место' : 'Указать место'}>
          <IconButton size="small" sx={{ color: '#fff' }} onClick={() => setPickerOpen(true)}>
            <EditLocationAltOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
      {pickerOpen && (
        <PlacesPickerDialog
          serverId={serverId}
          selection={{ catalog_file_ids: [catalogFileId] }}
          count={1}
          allowReset={Boolean(placesQuery.data?.manual)}
          onClose={() => setPickerOpen(false)}
          onDone={() => {
            setPickerOpen(false);
            queryClient.invalidateQueries({ queryKey: ['places', serverId] });
            queryClient.invalidateQueries({ queryKey: ['fileAnnotations', serverId] });
          }}
        />
      )}
    </Box>
  );
}
