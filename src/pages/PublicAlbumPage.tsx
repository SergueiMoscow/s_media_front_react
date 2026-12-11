import { useMemo, useState } from 'react';
import { Box, Chip, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import PlayCircleOutlinedIcon from '@mui/icons-material/PlayCircleOutlined';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { fetchPublicAlbum, queryKeys } from '../api';
import { formatDuration } from '../utils/format';
import { isImageType, isVideoType } from '../utils/media';
import type { PublicAlbumItem } from '../types/albums';
import type { FileObject } from '../types/models';
import Lightbox from '../components/Lightbox';
import { useAlbumFilter } from '../hooks/useAlbumFilter';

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

  const { query, setQuery, selectedTags, toggleTag, allTags, filtered } = useAlbumFilter(items);
  const filterActive = query.trim() !== '' || selectedTags.length > 0;

  const imageItems = useMemo(
    () => filtered.filter((i) => isImageType(i.type ?? '')),
    [filtered],
  );
  const imageFiles: FileObject[] = useMemo(
    () =>
      imageItems.map((i) => ({
        id: i.catalog_file_id,
        type: i.type ?? '',
        name: null,
        note: i.note,
        size: 0,
      })),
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

      {items.length > 0 && (
        <Stack spacing={1.5} sx={{ mb: 2 }}>
          <TextField
            size="small"
            fullWidth
            placeholder="Поиск по описанию…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {allTags.length > 0 && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {allTags.map((tag) => {
                const selected = selectedTags.includes(tag);
                return (
                  <Chip
                    key={tag}
                    label={tag}
                    size="small"
                    color={selected ? 'primary' : 'default'}
                    variant={selected ? 'filled' : 'outlined'}
                    onClick={() => toggleTag(tag)}
                  />
                );
              })}
            </Box>
          )}
        </Stack>
      )}

      {filtered.length === 0 && (
        <Typography variant="body1" color="text.secondary" align="center">
          {items.length === 0 && !filterActive ? 'В альбоме нет файлов.' : 'Ничего не найдено.'}
        </Typography>
      )}

      <Box sx={{ display: 'grid', gap: { xs: 0.5, sm: 2 }, ...GRID_COLUMNS }}>
        {filtered.map((item) => {
          const video = isVideoType(item.type ?? '');
          const image = isImageType(item.type ?? '');
          return (
            <Box key={item.catalog_file_id}>
              <Box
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
              <Box sx={{ mt: 0.25, px: 0.25 }}>
                {video && item.duration != null && (
                  <Typography variant="caption" color="text.secondary" align="center" sx={{ display: 'block' }}>
                    {formatDuration(item.duration)}
                  </Typography>
                )}
                {item.note && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    align="center"
                    sx={{
                      display: 'block',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {item.note}
                  </Typography>
                )}
                {item.tags.length > 0 && (
                  <Box
                    sx={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 0.5,
                      justifyContent: 'center',
                      mt: item.note ? 0.25 : 0,
                    }}
                  >
                    {item.tags.map((tag) => (
                      <Chip key={tag} label={tag} size="small" onClick={() => toggleTag(tag)} />
                    ))}
                  </Box>
                )}
              </Box>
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
