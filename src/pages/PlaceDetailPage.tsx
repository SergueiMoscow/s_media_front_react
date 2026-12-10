import { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Breadcrumbs,
  Card,
  CardActionArea,
  CircularProgress,
  Link,
  Typography,
} from '@mui/material';
import PlayCircleOutlinedIcon from '@mui/icons-material/PlayCircleOutlined';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { fetchPlace, fetchPlaceFiles, fetchPlaces, queryKeys } from '../api';
import EmptyState from '../components/EmptyState';
import FilePlacesBar from '../components/FilePlacesBar';
import Lightbox from '../components/Lightbox';
import PaginationBar from '../components/PaginationBar';
import { useAccessibleServers } from '../hooks/useAccessibleServers';
import type { FileObject } from '../types/models';
import type { PlaceFile } from '../types/places';
import { placeName } from '../types/places';
import { analyzerErrorMessage } from '../utils/analyzer';
import { fileUrl, previewUrl } from '../utils/media';
import PlaceCard, { PlacesAttribution } from '../components/PlaceCard';

const FILES_LIMIT = 48;
const CHILDREN_LIMIT = 100;

/** Псевдо-FileObject файла каталога для Lightbox. */
function toFileObject(file: PlaceFile): FileObject {
  return { id: file.catalog_file_id, type: file.kind === 'video' ? 'mp4' : 'jpg', size: 0 };
}

/** Страница места: путь, вложенные места, фото (contracts/places.md §8). */
export default function PlaceDetailPage() {
  const { server_id: serverId = '', place_id: placeIdRaw = '' } = useParams();
  // Новое место — новое состояние (страница фото, просмотр).
  return <PlaceDetail key={`${serverId}/${placeIdRaw}`} serverId={serverId} placeId={Number(placeIdRaw)} />;
}

function PlaceDetail({ serverId, placeId }: { serverId: string; placeId: number }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const serversQuery = useAccessibleServers();
  const server = serversQuery.servers.find((s) => s.id === serverId);
  const editable = Boolean(server && server.access !== 'view');

  const placeQuery = useQuery({
    queryKey: queryKeys.place(serverId, placeId),
    queryFn: () => fetchPlace(serverId, placeId),
    enabled: Boolean(serverId && placeId),
  });

  const childrenParams = { parent_id: placeId, limit: CHILDREN_LIMIT };
  const childrenQuery = useQuery({
    queryKey: queryKeys.places(serverId, childrenParams),
    queryFn: () => fetchPlaces(serverId, childrenParams),
    enabled: Boolean(serverId && placeId) && placeQuery.data?.level !== 'city',
  });

  const filesParams = { limit: FILES_LIMIT, offset: (page - 1) * FILES_LIMIT };
  const filesQuery = useQuery({
    queryKey: queryKeys.placeFiles(serverId, placeId, filesParams),
    queryFn: () => fetchPlaceFiles(serverId, placeId, filesParams),
    enabled: Boolean(serverId && placeId),
  });

  const files = useMemo(
    () => (filesQuery.data?.items ?? []).filter((f) => f.catalog_file_id),
    [filesQuery.data],
  );
  const images = useMemo(() => files.filter((f) => f.kind !== 'video'), [files]);

  const openFile = (file: PlaceFile) => {
    if (file.kind === 'video') {
      window.open(fileUrl(serverId, '', { id: file.catalog_file_id }), '_blank', 'noopener');
      return;
    }
    const index = images.findIndex((f) => f.scanned_file_id === file.scanned_file_id);
    if (index !== -1) setLightboxIndex(index);
  };

  if (!serverId || !placeId) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="warning">Не указаны сервер или место.</Alert>
      </Box>
    );
  }

  if (placeQuery.isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (placeQuery.isError || !placeQuery.data) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="warning">{analyzerErrorMessage(placeQuery.error)}</Alert>
      </Box>
    );
  }

  const place = placeQuery.data;
  const children = childrenQuery.data?.items ?? [];
  const placesLink = `/places?server=${encodeURIComponent(serverId)}`;

  return (
    <Box sx={{ p: 3 }}>
      <Breadcrumbs sx={{ mb: 1 }}>
        <Link component={RouterLink} to={placesLink} underline="hover" color="inherit">
          Места
        </Link>
        {place.ancestors.map((ancestor) => (
          <Link
            key={ancestor.place_id}
            component={RouterLink}
            to={`/places/${serverId}/${ancestor.place_id}`}
            underline="hover"
            color="inherit"
          >
            {placeName(ancestor)}
          </Link>
        ))}
        <Typography color="text.primary">{placeName(place)}</Typography>
      </Breadcrumbs>

      <Typography variant="h5" gutterBottom>
        {placeName(place)}
        {place.name_ru && place.name_ru !== place.name_en && (
          <Typography component="span" variant="body1" color="text.secondary" sx={{ ml: 1 }}>
            {place.name_en}
          </Typography>
        )}
      </Typography>

      {children.length > 0 && (
        <>
          <Typography variant="subtitle1" sx={{ mt: 2, mb: 1 }}>
            {place.level === 'country' ? 'Регионы и города' : 'Города'}
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 3 }}>
            {children.map((child) => (
              <PlaceCard
                key={child.place_id}
                serverId={serverId}
                place={child}
                onOpen={() => navigate(`/places/${serverId}/${child.place_id}`)}
              />
            ))}
          </Box>
        </>
      )}

      <Typography variant="subtitle1" sx={{ mb: 1 }}>
        Фото{filesQuery.data ? ` (${filesQuery.data.total})` : ''}
      </Typography>

      {filesQuery.isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : filesQuery.isError ? (
        <Alert severity="warning">{analyzerErrorMessage(filesQuery.error)}</Alert>
      ) : files.length === 0 ? (
        <EmptyState message="Фото в этом месте нет." />
      ) : (
        <>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {files.map((file) => (
              <Card key={file.scanned_file_id} sx={{ width: 160, position: 'relative' }}>
                <CardActionArea onClick={() => openFile(file)}>
                  <Box
                    component="img"
                    src={previewUrl(serverId, '', { id: file.catalog_file_id })}
                    alt=""
                    loading="lazy"
                    sx={{ width: '100%', height: 160, objectFit: 'cover', display: 'block' }}
                  />
                  {file.kind === 'video' && (
                    <PlayCircleOutlinedIcon
                      sx={{ position: 'absolute', top: 8, right: 8, color: '#fff' }}
                    />
                  )}
                </CardActionArea>
              </Card>
            ))}
          </Box>
          <PaginationBar
            page={page}
            totalItems={filesQuery.data?.total ?? 0}
            perPage={FILES_LIMIT}
            onChange={setPage}
          />
        </>
      )}

      <PlacesAttribution />

      {lightboxIndex !== null && (
        <Lightbox
          open={lightboxIndex !== null}
          files={images.map(toFileObject)}
          index={lightboxIndex}
          getSrc={(file) => fileUrl(serverId, '', { id: file.id })}
          renderInfo={(file) =>
            file.id ? (
              <FilePlacesBar
                serverId={serverId}
                catalogFileId={file.id}
                editable={editable}
                onPlaceClick={(id) => {
                  setLightboxIndex(null);
                  navigate(`/places/${serverId}/${id}`);
                }}
              />
            ) : null
          }
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
        />
      )}
    </Box>
  );
}
