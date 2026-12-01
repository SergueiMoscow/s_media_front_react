import { useMemo, useState } from 'react';
import { Box, CircularProgress, Dialog, IconButton, Stack, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import PlayCircleOutlinedIcon from '@mui/icons-material/PlayCircleOutlined';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { fetchPublicAlbum, queryKeys } from '../api';
import { isImageType, isVideoType } from '../utils/media';
import type { PublicAlbumItem } from '../types/albums';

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
    <Box sx={{ p: 3 }}>
      <Stack spacing={3} sx={{ maxWidth: 1200, mx: 'auto' }}>
        <Typography variant="h5" align="center" sx={{ wordBreak: 'break-word' }}>
          {name}
        </Typography>

        {items.length === 0 && (
          <Typography variant="body1" color="text.secondary" align="center">
            В альбоме нет файлов.
          </Typography>
        )}

        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'center' }}>
          {items.map((item) => {
            const video = isVideoType(item.type ?? '');
            const image = isImageType(item.type ?? '');
            return (
              <Box
                key={item.catalog_file_id}
                onClick={() => openItem(item)}
                sx={{
                  width: 220,
                  height: 180,
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  bgcolor: 'action.hover',
                  borderRadius: 1,
                  overflow: 'hidden',
                  position: 'relative',
                  cursor: 'pointer',
                }}
              >
                {(image || video) && (
                  <img
                    src={item.preview_url}
                    alt=""
                    loading="lazy"
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                  />
                )}
                {video && (
                  <PlayCircleOutlinedIcon
                    sx={{ position: 'absolute', color: 'rgba(255,255,255,0.9)', fontSize: 48 }}
                  />
                )}
                {!image && !video && (
                  <Typography variant="body2" color="text.secondary">
                    {item.type ?? 'файл'}
                  </Typography>
                )}
              </Box>
            );
          })}
        </Box>
      </Stack>

      {lightboxIndex !== null && imageItems.length > 0 && (
        <PublicLightbox
          items={imageItems}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
        />
      )}
    </Box>
  );
}

interface PublicLightboxProps {
  items: PublicAlbumItem[];
  index: number;
  onClose: () => void;
  onIndexChange: (index: number) => void;
}

function PublicLightbox({ items, index, onClose, onIndexChange }: PublicLightboxProps) {
  const current = items[index];

  const prev = () => {
    if (items.length > 1) onIndexChange((index - 1 + items.length) % items.length);
  };
  const next = () => {
    if (items.length > 1) onIndexChange((index + 1) % items.length);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidth="xl"
      fullWidth
      slotProps={{ paper: { sx: { bgcolor: 'rgba(0,0,0,0.92)', m: 0 } } }}
    >
      <Box
        sx={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '90vh',
        }}
      >
        <IconButton
          onClick={onClose}
          sx={{ position: 'absolute', top: 8, right: 8, color: '#fff', zIndex: 1 }}
          aria-label="Закрыть"
        >
          <CloseIcon />
        </IconButton>
        {items.length > 1 && (
          <IconButton onClick={prev} sx={{ position: 'absolute', left: 8, color: '#fff', zIndex: 1 }} aria-label="Предыдущее">
            <ChevronLeftIcon fontSize="large" />
          </IconButton>
        )}
        {current && (
          <Box sx={{ textAlign: 'center', maxWidth: '100%', px: 6 }}>
            <img
              src={current.file_url}
              alt=""
              style={{ maxWidth: '100%', maxHeight: '82vh', objectFit: 'contain' }}
            />
          </Box>
        )}
        {items.length > 1 && (
          <IconButton onClick={next} sx={{ position: 'absolute', right: 8, color: '#fff', zIndex: 1 }} aria-label="Следующее">
            <ChevronRightIcon fontSize="large" />
          </IconButton>
        )}
      </Box>
    </Dialog>
  );
}
