import { Box, Card, CardActionArea, CardContent, Typography } from '@mui/material';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import type { PlaceWithFiles } from '../types/places';
import { placeName } from '../types/places';
import { previewUrl } from '../utils/media';

/** Атрибуция источников справочника мест (GeoNames — CC BY 4.0). */
export function PlacesAttribution() {
  return (
    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 3 }}>
      Географические данные: GeoNames (CC BY 4.0, geonames.org), Natural Earth (naturalearthdata.com).
    </Typography>
  );
}

/** Карточка места: обложка, имя, число фото. */
interface PlaceCardProps {
  serverId: string;
  place: PlaceWithFiles;
  onOpen: () => void;
}

export default function PlaceCard({ serverId, place, onOpen }: PlaceCardProps) {
  const cover = place.cover.catalog_file_id
    ? previewUrl(serverId, '', { id: place.cover.catalog_file_id })
    : '';
  return (
    <Card sx={{ width: 200 }}>
      <CardActionArea onClick={onOpen}>
        {cover ? (
          <Box
            component="img"
            src={cover}
            alt={placeName(place)}
            loading="lazy"
            sx={{ width: '100%', height: 150, objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <Box
            sx={{
              height: 150,
              bgcolor: 'action.hover',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <PlaceOutlinedIcon color="disabled" fontSize="large" />
          </Box>
        )}
        <CardContent sx={{ py: 1 }}>
          <Typography variant="body1" noWrap title={placeName(place)}>
            {placeName(place)}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {place.files_count} фото · {place.country_code}
          </Typography>
        </CardContent>
      </CardActionArea>
    </Card>
  );
}
