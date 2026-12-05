import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardActions,
  CardContent,
  Chip,
  CircularProgress,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import SearchIcon from '@mui/icons-material/Search';
import BlockIcon from '@mui/icons-material/Block';
import UndoIcon from '@mui/icons-material/Undo';
import LibraryAddIcon from '@mui/icons-material/LibraryAdd';
import PlaylistRemoveIcon from '@mui/icons-material/PlaylistRemove';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  assignCluster,
  fetchClusters,
  fetchPeople,
  promoteCluster,
  queryKeys,
  setClusterIgnored,
  unpromoteCluster,
} from '../api';
import { errorMessageFromResponse } from '../api/client';
import type { ClustersParams, FaceCluster, PersonSummary } from '../types/analyzer';
import LazyFaceThumb from '../components/LazyFaceThumb';
import NameClusterDialog, { type AssignBody } from '../components/NameClusterDialog';
import ClusterFacesDialog from '../components/ClusterFacesDialog';
import PersonFacesDialog from '../components/PersonFacesDialog';
import CandidatesDialog from '../components/CandidatesDialog';
import EmptyState from '../components/EmptyState';
import PaginationBar from '../components/PaginationBar';
import { useToast } from '../components/ToastContext';
import { analyzerErrorMessage } from '../utils/analyzer';
import { serverLabel, useAccessibleServers } from '../hooks/useAccessibleServers';
import RenameNameDialog from '../components/RenameNameDialog';
import AliasesDialog from '../components/AliasesDialog';

const LIMIT = 24;

type ModeFilter = 'people' | 'unassigned' | 'ignored';

interface CandidatesTarget {
  personId: string;
  personName: string;
}

export default function FacesPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [selectedServerId, setSelectedServerId] = useState('');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('people');
  const [minSize, setMinSize] = useState(2);
  const [page, setPage] = useState(1);
  const [nameTarget, setNameTarget] = useState<FaceCluster | null>(null);
  const [viewTarget, setViewTarget] = useState<FaceCluster | null>(null);
  const [personFacesTarget, setPersonFacesTarget] = useState<PersonSummary | null>(null);
  const [candidatesTarget, setCandidatesTarget] = useState<CandidatesTarget | null>(null);
  const [assignLoading, setAssignLoading] = useState(false);
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [aliasesOpen, setAliasesOpen] = useState(false);

  // Свои узлы и узлы из полученных доступов (shared-users §6).
  const serversQuery = useAccessibleServers();

  const analyzerServers = serversQuery.servers.filter((s) => s.hasAnalyzer);
  // Эффективный выбранный сервер: если выбранного нет в списке — берём первый.
  const selectedServer =
    analyzerServers.find((s) => s.id === selectedServerId) ?? analyzerServers[0];
  const serverId = selectedServer?.id ?? '';
  const isOwner = selectedServer?.access === 'owner';
  const canEdit = selectedServer?.access !== 'view';

  const peopleParams = { limit: LIMIT, offset: (page - 1) * LIMIT };
  const peopleQuery = useQuery({
    queryKey: queryKeys.people(serverId, peopleParams),
    queryFn: () => fetchPeople(serverId, peopleParams),
    enabled: Boolean(serverId) && modeFilter === 'people',
  });

  const clustersParams: ClustersParams = {
    unassigned: modeFilter === 'unassigned' ? true : undefined,
    ignored: modeFilter === 'ignored' ? true : false,
    min_size: minSize,
    limit: LIMIT,
    offset: (page - 1) * LIMIT,
  };
  const clustersQuery = useQuery({
    queryKey: queryKeys.clusters(serverId, clustersParams),
    queryFn: () => fetchClusters(serverId, clustersParams),
    enabled: Boolean(serverId) && modeFilter !== 'people',
  });

  const invalidateList = () => {
    queryClient.invalidateQueries({ queryKey: ['people', serverId] });
    queryClient.invalidateQueries({ queryKey: ['clusters', serverId] });
  };

  const handleAssign = async (body: AssignBody) => {
    if (!nameTarget) return;
    setAssignLoading(true);
    try {
      await assignCluster(serverId, nameTarget.id, body);
      setNameTarget(null);
      invalidateList();
      showToast('Кластер назван', 'success');
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;
      showToast(errorMessageFromResponse(data) || 'Ошибка именования', 'error');
    } finally {
      setAssignLoading(false);
    }
  };

  const handleToggleIgnore = async (cluster: FaceCluster) => {
    try {
      await setClusterIgnored(serverId, cluster.id, !cluster.ignored);
      invalidateList();
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;
      showToast(errorMessageFromResponse(data) || 'Ошибка', 'error');
    }
  };

  const handlePromoteCluster = async (cluster: FaceCluster) => {
    try {
      await promoteCluster(serverId, cluster.id, cluster.person_name ?? '');
      invalidateList();
      showToast('Добавлено в каталог', 'success');
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;
      showToast(errorMessageFromResponse(data) || 'Ошибка', 'error');
    }
  };

  const handleUnpromoteCluster = async (cluster: FaceCluster) => {
    try {
      await unpromoteCluster(serverId, cluster.id);
      invalidateList();
      showToast('Убрано из каталога', 'success');
    } catch (error) {
      const data = axios.isAxiosError(error) ? error.response?.data : undefined;
      showToast(errorMessageFromResponse(data) || 'Ошибка', 'error');
    }
  };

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

  const people = peopleQuery.data?.items ?? [];
  const peopleTotal = peopleQuery.data?.total ?? 0;
  const clusters = clustersQuery.data?.items ?? [];
  const clustersTotal = clustersQuery.data?.total ?? 0;

  const isPeopleMode = modeFilter === 'people';

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" gutterBottom>
        Лица
      </Typography>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel id="faces-server-label">Сервер</InputLabel>
          <Select
            labelId="faces-server-label"
            label="Сервер"
            value={serverId}
            onChange={(event) => {
              setSelectedServerId(event.target.value);
              setPage(1);
            }}
          >
            {analyzerServers.map((server) => (
              <MenuItem key={server.id} value={server.id}>
                {serverLabel(server)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel id="faces-mode-label">Режим</InputLabel>
          <Select
            labelId="faces-mode-label"
            label="Режим"
            value={modeFilter}
            onChange={(event) => {
              setModeFilter(event.target.value as ModeFilter);
              setPage(1);
            }}
          >
            <MenuItem value="people">Люди</MenuItem>
            <MenuItem value="unassigned">Без имени</MenuItem>
            <MenuItem value="ignored">Игнорируемые</MenuItem>
          </Select>
        </FormControl>

        {!isPeopleMode && (
          <TextField
            size="small"
            type="number"
            label="Мин. размер"
            value={minSize}
            onChange={(event) => {
              setMinSize(Math.max(1, Number(event.target.value) || 2));
              setPage(1);
            }}
            slotProps={{ htmlInput: { min: 1, step: 1 } }}
            sx={{ width: 140 }}
          />
        )}

        {!isOwner && (
          <Button size="small" onClick={() => setAliasesOpen(true)}>
            Мои переименования
          </Button>
        )}
      </Stack>

      {isPeopleMode ? (
        peopleQuery.isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        ) : peopleQuery.isError ? (
          <Alert severity="warning">{analyzerErrorMessage(peopleQuery.error)}</Alert>
        ) : people.length === 0 ? (
          <EmptyState message="Людей нет." />
        ) : (
          <>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              {people.map((person) => (
                <Card key={person.person_id} sx={{ width: 200 }}>
                  <CardActionArea onClick={() => setPersonFacesTarget(person)}>
                    <Box sx={{ display: 'flex', justifyContent: 'center', p: 1 }}>
                      {person.sample_face_ids[0] != null ? (
                        <LazyFaceThumb
                          serverId={serverId}
                          faceId={person.sample_face_ids[0]}
                          size={96}
                        />
                      ) : (
                        <Box
                          sx={{ width: 96, height: 96, bgcolor: 'action.hover', borderRadius: 1 }}
                        />
                      )}
                    </Box>
                    <CardContent sx={{ pt: 1 }}>
                      <Typography variant="body1" noWrap title={person.names[0] ?? ''}>
                        {person.names[0] ?? 'Без имени'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {person.face_count} лиц
                      </Typography>
                      {person.total_files_count > 0 && (
                        <Box sx={{ mt: 0.5 }}>
                          <Chip
                            size="small"
                            variant="outlined"
                            label={`${person.catalog_files_count}/${person.total_files_count} в каталоге`}
                          />
                        </Box>
                      )}
                    </CardContent>
                  </CardActionArea>
                  <CardActions sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                    {!isOwner && person.names[0] && (
                      <Tooltip title="Переименовать для себя">
                        <IconButton size="small" onClick={() => setRenameTarget(person.names[0])}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title="Похожие">
                      <IconButton
                        size="small"
                        onClick={() =>
                          setCandidatesTarget({
                            personId: person.person_id,
                            personName: person.names[0] ?? '',
                          })
                        }
                      >
                        <SearchIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </CardActions>
                </Card>
              ))}
            </Box>

            <PaginationBar
              page={page}
              totalItems={peopleTotal}
              perPage={LIMIT}
              onChange={setPage}
            />
          </>
        )
      ) : clustersQuery.isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : clustersQuery.isError ? (
        <Alert severity="warning">{analyzerErrorMessage(clustersQuery.error)}</Alert>
      ) : clusters.length === 0 ? (
        <EmptyState message="Кластеров нет." />
      ) : (
        <>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            {clusters.map((cluster) => (
              <Card key={cluster.id} sx={{ width: 200 }}>
                <CardActionArea onClick={() => setViewTarget(cluster)}>
                  <Box sx={{ display: 'flex', justifyContent: 'center', p: 1 }}>
                    {cluster.sample_face_ids[0] != null ? (
                      <LazyFaceThumb
                        serverId={serverId}
                        faceId={cluster.sample_face_ids[0]}
                        size={96}
                      />
                    ) : (
                      <Box
                        sx={{ width: 96, height: 96, bgcolor: 'action.hover', borderRadius: 1 }}
                      />
                    )}
                  </Box>
                  <CardContent sx={{ pt: 1 }}>
                    <Typography variant="body1" noWrap title={cluster.person_name ?? ''}>
                      {cluster.person_name ?? 'Без имени'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {cluster.size} лиц
                    </Typography>
                    {cluster.ignored && (
                      <Box sx={{ mt: 0.5 }}>
                        <Chip size="small" color="warning" label="игнорируется" />
                      </Box>
                    )}
                    {cluster.total_files_count > 0 && (
                      <Box sx={{ mt: 0.5 }}>
                        <Chip
                          size="small"
                          variant="outlined"
                          label={`${cluster.catalog_files_count}/${cluster.total_files_count} в каталоге`}
                        />
                      </Box>
                    )}
                  </CardContent>
                </CardActionArea>
                <CardActions sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                  {canEdit && (
                    <Tooltip title="Назвать">
                      <IconButton size="small" onClick={() => setNameTarget(cluster)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {cluster.person_id && (
                    <Tooltip title="Похожие">
                      <IconButton
                        size="small"
                        onClick={() =>
                          setCandidatesTarget({
                            personId: cluster.person_id!,
                            personName: cluster.person_name ?? '',
                          })
                        }
                      >
                        <SearchIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {canEdit && (
                    <Tooltip title={cluster.ignored ? 'Вернуть' : 'Игнорировать'}>
                      <IconButton size="small" onClick={() => handleToggleIgnore(cluster)}>
                        {cluster.ignored ? (
                          <UndoIcon fontSize="small" />
                        ) : (
                          <BlockIcon fontSize="small" />
                        )}
                      </IconButton>
                    </Tooltip>
                  )}
                  {canEdit &&
                    cluster.person_name &&
                    cluster.catalog_files_count < cluster.total_files_count && (
                      <Tooltip title="Добавить все в каталог">
                        <IconButton size="small" onClick={() => handlePromoteCluster(cluster)}>
                          <LibraryAddIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  {isOwner && cluster.catalog_files_count > 0 && (
                    <Tooltip title="Убрать из каталога">
                      <IconButton size="small" onClick={() => handleUnpromoteCluster(cluster)}>
                        <PlaylistRemoveIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                </CardActions>
              </Card>
            ))}
          </Box>

          <PaginationBar
            page={page}
            totalItems={clustersTotal}
            perPage={LIMIT}
            onChange={setPage}
          />
        </>
      )}

      {nameTarget && (
        <NameClusterDialog
          serverId={serverId}
          loading={assignLoading}
          onSubmit={handleAssign}
          onClose={() => setNameTarget(null)}
        />
      )}

      {renameTarget !== null && (
        <RenameNameDialog
          serverId={serverId}
          name={renameTarget}
          kind="person"
          isOwner={isOwner}
          onClose={() => setRenameTarget(null)}
          onDone={invalidateList}
        />
      )}

      {aliasesOpen && (
        <AliasesDialog
          serverId={serverId}
          onClose={() => setAliasesOpen(false)}
          onChanged={invalidateList}
        />
      )}

      {viewTarget && (
        <ClusterFacesDialog
          serverId={serverId}
          cluster={viewTarget}
          onClustersChanged={invalidateList}
          onClose={() => setViewTarget(null)}
        />
      )}

      {personFacesTarget && (
        <PersonFacesDialog
          serverId={serverId}
          person={personFacesTarget}
          onListChanged={invalidateList}
          onClose={() => setPersonFacesTarget(null)}
        />
      )}

      {candidatesTarget && (
        <CandidatesDialog
          serverId={serverId}
          personId={candidatesTarget.personId}
          personName={candidatesTarget.personName}
          onClustersChanged={invalidateList}
          onClose={() => setCandidatesTarget(null)}
        />
      )}
    </Box>
  );
}
