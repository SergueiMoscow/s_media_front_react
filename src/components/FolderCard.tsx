import { Box, Card, CardActionArea, CardContent, Chip, CircularProgress, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { fetchFolderCollage, queryKeys } from '../api';
import { foldersImageUrl } from '../utils/media';
import type { Folder } from '../types/models';
import { LEVEL_LABELS } from '../utils/sharing';

interface FolderCardProps {
  folder: Folder;
  server: string;
  storage: string;
  parentPath?: string;
}

export default function FolderCard({ folder, server, storage, parentPath = '' }: FolderCardProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const resolvedServer = folder.server_id ?? server;
  const resolvedStorage = folder.storage_id ?? storage;
  const folderPath =
    folder.path !== undefined
      ? folder.path
      : parentPath
        ? `${parentPath}/${folder.name}`
        : folder.name;

  const title = folder.name || folder.storage_name || '';
  const imageUrl = folder.image_url ?? foldersImageUrl(folder.folders_count.direct);

  const collageQuery = useQuery({
    queryKey: queryKeys.folderCollage(resolvedServer, resolvedStorage, folderPath),
    queryFn: () => fetchFolderCollage(resolvedServer, resolvedStorage, folderPath),
    enabled: Boolean(resolvedServer && resolvedStorage),
    staleTime: Infinity,
  });

  const handleClick = () => {
    const base = `/folder_content/${resolvedServer}/${resolvedStorage}`;
    // Внутри хранилища сохраняем «смотреть как» (?as=) и фильтр медиа (?media=).
    const params = new URLSearchParams();
    if (server) {
      const viewAs = searchParams.get('as');
      const media = searchParams.get('media');
      if (viewAs) params.set('as', viewAs);
      if (media) params.set('media', media);
    }
    const query = params.toString() ? `?${params.toString()}` : '';
    navigate(folderPath ? `${base}/${folderPath}${query}` : `${base}${query}`);
  };

  return (
    <Card sx={{ width: 280 }}>
      <CardActionArea onClick={handleClick}>
        <CardContent sx={{ textAlign: 'center' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }} noWrap title={title}>
            {title}
          </Typography>

          {(folder.storage_name || folder.server_name) && (
            <Typography variant="caption" color="text.secondary">
              {folder.storage_name}
              {folder.server_name ? ` (${folder.server_name})` : ''}
            </Typography>
          )}

          {folder.owner_username && folder.access && (
            <Box>
              <Chip
                size="small"
                variant="outlined"
                color="secondary"
                label={`от ${folder.owner_username} · ${LEVEL_LABELS[folder.access]}`}
              />
            </Box>
          )}

          <Box sx={{ my: 1 }}>
            <img
              src={imageUrl}
              alt="folder"
              style={{ maxWidth: '100%', height: 60, objectFit: 'contain' }}
            />
          </Box>
          <Typography variant="caption">
            Папок: {folder.folders_count.direct}{' '}
            <Typography component="span" variant="caption" color="text.secondary">
              (всего {folder.folders_count.total})
            </Typography>
          </Typography>
        </CardContent>
      </CardActionArea>

      <CardContent sx={{ pt: 0, textAlign: 'center' }}>
        {collageQuery.isLoading && <CircularProgress size={16} />}
        {collageQuery.isSuccess && collageQuery.data ? (
          <img
            src={collageQuery.data}
            alt="collage"
            style={{
              maxWidth: '100%',
              maxHeight: 140,
              objectFit: 'contain',
              cursor: 'pointer',
              display: 'block',
              margin: '0 auto',
            }}
            onClick={handleClick}
          />
        ) : null}
        <Typography variant="caption">
          Файлов: {folder.files_count.direct}{' '}
          <Typography component="span" variant="caption" color="text.secondary">
            (всего {folder.files_count.total})
          </Typography>
        </Typography>
      </CardContent>
    </Card>
  );
}
