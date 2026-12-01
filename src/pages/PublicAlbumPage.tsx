import { useMemo, useState } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import PlayCircleOutlinedIcon from '@mui/icons-material/PlayCircleOutlined';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { fetchPublicAlbum, queryKeys } from '../api';
import { isImageType, isVideoType } from '../utils/media';
import type { PublicAlbumItem } from '../types/albums';
import type { FileObject } from '../types/models';
import Lightbox from '../components/Lightbox';

const GRID_COLUMNS = {
  gridTemplateColumns: 'repeat(2, 1fr)',
  '@media (min-width: 400px)': { gridTemplateColumns: 'repeat(3, 1fr)' },
  '@media (min-width: 600px)': { gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' },
};

/**
 * Публичная страница альбома (без логина). Только чтение.
 * Препросмотр и файлы — по готовым подписанным URL из API.
 */
export default function PublicAlbumPage() {
  const { token = '' } = useParams();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const albumQuery = useQuery({
    queryKey: queryKeys.publicAlbum(token),
    queryFn: () => fetchPublicAlbum(token),
    enabled: Boolean(token),
  });

  const items = albumQuery.data?.items ?? [];
  const imageItems = useMemo(() => items.filter((i) => isImageType(i.type ?? '')), [items]);
  const imageFiles: FileObject[] = useMemo(
    () => imageItems.map((i) => ({ id: i.catalog_file_id, type: i.type ?? '', name: null, size: 0 })),
    [imageItems],
  );

  const openItem = (item: PublicAlbumItem) => {
    if (isVideoType(item.type ?? '')) {
      window.open(item.file_url, '_blank', 'noopener');
      return;
    }
    if (isImageType(item.type ?? '')) {
      const index = imageItems.findIndex((i) => i.catalog_file_id === item.catalog_file_id);
      if (index !== -1) setLightboxIndex(index);
    }
  };

  if (albumQuery.isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (albumQuery.isError) {
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '100vh',
          p: 3,
        }}
      >
        <Typography variant="h6" color="text.secondary" align="center">
          Ссылка недоступна или отозвана.
        </Typography>
      </Box>
    );
  }

  const name = albumQuery.data?.album.name ?? '';

  return (
    <Box sx={{ p: { xs: 0.5, sm: 3 } }}>
      <Typography variant="h5" align="center" sx={{ wordBreak: 'break-word', mb: 2 }}>
        {name}
      </Typography>

      {items.length === 0 && (
        <Typography variant="body1" color="text.secondary" align="center">
          В альбоме нет файлов.
        </Typography>
      )}

      <Box sx={{ display: 'grid', gap: { xs: 0.5, sm: 2 }, ...GRID_COLUMNS }}>
        {items.map((item) => {
          const video = isVideoType(item.type ?? '');
          const image = isImageType(item.type ?? '');
          return (
            <Box
              key={item.catalog_file_id}
              onClick={() => openItem(item)}
              sx={{
                position: 'relative',
                aspectRatio: '1',
                overflow: 'hidden',
                bgcolor: 'action.hover',
                borderRadius: 1,
                cursor: 'pointer',
              }}
            >
              {(image || video) && (
                <img
                  src={item.preview_url}
                  alt=""
                  loading="lazy"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              )}
              {video && (
                <PlayCircleOutlinedIcon
                  sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'rgba(255,255,255,0.9)', fontSize: 48 }}
                />
              )}
              {!image && !video && (
                <Box
                  sx={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Typography variant="body2" color="text.secondary">
                    {item.type ?? 'файл'}
                  </Typography>
                </Box>
              )}
            </Box>
          );
        })}
      </Box>

      {lightboxIndex !== null && (
        <Lightbox
          open={lightboxIndex !== null}
          files={imageFiles}
          index={lightboxIndex}
          getSrc={(_file, idx) => imageItems[idx]?.file_url ?? ''}
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
        />
      )}
    </Box>
  );
}
