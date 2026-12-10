import {
  Alert,
  Box,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { fetchPlaces, queryKeys } from '../api';
import EmptyState from '../components/EmptyState';
import PaginationBar from '../components/PaginationBar';
import PlaceCard, { PlacesAttribution } from '../components/PlaceCard';
import { serverLabel, useAccessibleServers } from '../hooks/useAccessibleServers';
import type { PlaceLevel } from '../types/places';
import { analyzerErrorMessage } from '../utils/analyzer';

const LIMIT = 24;

const LEVEL_TABS: Array<{ value: PlaceLevel; label: string }> = [
  { value: 'city', label: 'Города' },
  { value: 'region', label: 'Регионы' },
  { value: 'country', label: 'Страны' },
];

function parseLevel(value: string | null): PlaceLevel {
  return value === 'region' || value === 'country' ? value : 'city';
}

/** «Места»: города / регионы / страны, где есть фото (contracts/places.md §8). */
export default function PlacesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const level = parseLevel(searchParams.get('level'));
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const serversQuery = useAccessibleServers();
  const analyzerServers = serversQuery.servers.filter((s) => s.hasAnalyzer);
  const selectedServer =
    analyzerServers.find((s) => s.id === searchParams.get('server')) ?? analyzerServers[0];
  const serverId = selectedServer?.id ?? '';

  const updateParams = (next: { server?: string; level?: PlaceLevel; page?: number }) => {
    setSearchParams({
      server: next.server ?? serverId,
      level: next.level ?? level,
      page: String(next.page ?? 1),
    });
  };

  const params = { level, limit: LIMIT, offset: (page - 1) * LIMIT };
  const placesQuery = useQuery({
    queryKey: queryKeys.places(serverId, params),
    queryFn: () => fetchPlaces(serverId, params),
    enabled: Boolean(serverId),
  });

  if (serversQuery.isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (serversQuery.isError) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">Не удалось загрузить список серверов</Alert>
      </Box>
    );
  }

  if (analyzerServers.length === 0) {
    return (
      <Box sx={{ p: 3 }}>
        <EmptyState message="Нет серверов с настроенным анализатором." />
      </Box>
    );
  }

  const places = placesQuery.data?.items ?? [];
  const total = placesQuery.data?.total ?? 0;

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        Места
      </Typography>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 1, alignItems: { sm: 'center' } }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel id="places-server-label">Сервер</InputLabel>
          <Select
            labelId="places-server-label"
            label="Сервер"
            value={serverId}
            onChange={(event) => updateParams({ server: event.target.value })}
          >
            {analyzerServers.map((server) => (
              <MenuItem key={server.id} value={server.id}>
                {serverLabel(server)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Tabs value={level} onChange={(_, value: PlaceLevel) => updateParams({ level: value })}>
          {LEVEL_TABS.map((tab) => (
            <Tab key={tab.value} value={tab.value} label={tab.label} />
          ))}
        </Tabs>
      </Stack>

      {placesQuery.isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : placesQuery.isError ? (
        <Alert severity="warning">{analyzerErrorMessage(placesQuery.error)}</Alert>
      ) : places.length === 0 ? (
        <EmptyState message="Мест пока нет: они появятся у фото с геометками или после ручной привязки." />
      ) : (
        <>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mt: 1 }}>
            {places.map((place) => (
              <PlaceCard
                key={place.place_id}
                serverId={serverId}
                place={place}
                onOpen={() => navigate(`/places/${serverId}/${place.place_id}`)}
              />
            ))}
          </Box>
          <PaginationBar
            page={page}
            totalItems={total}
            perPage={LIMIT}
            onChange={(next) => updateParams({ page: next })}
          />
        </>
      )}

      <PlacesAttribution />
    </Box>
  );
}
