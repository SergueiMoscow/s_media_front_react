import axios from 'axios';
import apiClient from './client';
import { BASE_URL, arrayBufferToBase64, folderCollageUrl, prepareRequestParams } from '../utils/media';
import type {
  CatalogObject,
  FileObject,
  Folder,
  Grant,
  Me,
  MediaFilterValue,
  NameAlias,
  PaginationInfo,
  RequestParams,
  Server,
  Storage,
} from '../types/models';
import type {
  AnalyzerFace,
  AnalyzerGeo,
  AnalyzerQueuePage,
  AnalyzerQueueParams,
  AnalyzerStats,
  CandidateCluster,
  CandidatesParams,
  ClustersParams,
  FaceCluster,
  Page,
  PatchFaceBody,
  PeopleParams,
  PersonSummary,
} from '../types/analyzer';
import type { Album, AlbumItem, PublicAlbum, ShareLink } from '../types/albums';
import type {
  FileAnnotations,
  FilePlaces,
  PlaceDetail,
  PlaceFile,
  PlaceLevel,
  PlaceSearchItem,
  PlacesParams,
  PlaceWithFiles,
} from '../types/places';

// ---------------------------------------------------------------------------
// Аутентификация
// ---------------------------------------------------------------------------

export interface TokenPair {
  access: string;
  refresh: string;
}

export async function loginRequest(username: string, password: string): Promise<TokenPair> {
  const response = await axios.post<TokenPair>(`${BASE_URL}/api/token/`, { username, password });
  return response.data;
}

// ---------------------------------------------------------------------------
// Серверы
// ---------------------------------------------------------------------------

export async function fetchServers(): Promise<Server[]> {
  const response = await apiClient.get<{ results: Server[] }>('/servers/');
  // API отдаёт id числом (автоинкремент), а тип Server.id объявлен строкой — приводим.
  return response.data.results.map((s) => ({ ...s, id: String(s.id) }));
}

export async function createServer(data: { name: string; url: string }): Promise<void> {
  await apiClient.post('/servers/', data);
}

export async function updateServer(id: string, data: { name: string; url: string }): Promise<void> {
  await apiClient.patch(`/servers/${id}/`, data);
}

export async function deleteServer(id: string): Promise<void> {
  await apiClient.delete(`/servers/${id}/`);
}

// ---------------------------------------------------------------------------
// Хранилища
// ---------------------------------------------------------------------------

export async function fetchStorages(serverId?: string): Promise<Storage[]> {
  const response = await apiClient.get<{ results: Storage[] }>('/storages/', {
    params: serverId ? { server_id: serverId } : undefined,
  });
  return response.data.results;
}

export async function createStorage(data: {
  server_id: string;
  key: string;
  name: string;
  path: string;
}): Promise<void> {
  await apiClient.post('/storages/', data);
}

export async function updateStorage(
  id: string,
  data: { server_id: string; key: string; name: string; path: string },
): Promise<void> {
  await apiClient.patch(`/storages/${id}/`, data);
}

export async function deleteStorage(serverId: string, storageId: string): Promise<void> {
  await apiClient.delete(`/storages/${serverId}/${storageId}/`);
}

// ---------------------------------------------------------------------------
// Главная
// ---------------------------------------------------------------------------

export async function fetchMain(): Promise<CatalogObject[]> {
  try {
    const response = await apiClient.get<{ results: { files: CatalogObject[] } }>('/main/');
    return response.data.results.files ?? [];
  } catch (error) {
    // API возвращает 404 при отсутствии серверов/файлов — считаем это пустым списком.
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return [];
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Содержимое хранилища
// ---------------------------------------------------------------------------

export interface FolderContentResponse {
  results: Folder;
  pagination: PaginationInfo;
}

export async function fetchFolderContent(
  server: string,
  storage: string,
  folderPath: string,
  page: number,
  viewAs?: number | null,
  media?: MediaFilterValue,
): Promise<FolderContentResponse> {
  const response = await apiClient.get<FolderContentResponse>(
    `/storage/${server}/${storage}/`,
    {
      params: {
        folder: folderPath,
        page,
        ...(media && media !== 'all' ? { media } : {}),
        ...viewAsParam(viewAs),
      },
    },
  );
  return response.data;
}

export async function fetchServersContent(): Promise<Folder[]> {
  const response = await apiClient.get<{ results: { folders: Folder[] } }>('/servers_content/');
  return response.data.results?.folders ?? [];
}

export async function fetchFolderCollage(server: string, storage: string, folder: string): Promise<string> {
  const url = folderCollageUrl(server, storage, folder);
  const response = await apiClient.get<ArrayBuffer>(url, { responseType: 'arraybuffer' });
  const base64 = arrayBufferToBase64(response.data);
  return base64 ? `data:image/jpeg;base64,${base64}` : '';
}

// ---------------------------------------------------------------------------
// Каталог
// ---------------------------------------------------------------------------

export interface CatalogContentResponse {
  files: FileObject[];
  pagination: PaginationInfo;
}

export async function fetchCatalogContent(
  serverId: string,
  storageId: string,
  params: RequestParams,
  viewAs?: number | null,
): Promise<CatalogContentResponse> {
  const prepared = prepareRequestParams(params);
  const response = await apiClient.get<CatalogContentResponse>(
    `/catalog_content/${serverId}/${storageId}/`,
    { params: { ...prepared, ...viewAsParam(viewAs) } },
  );
  return response.data;
}

export async function fetchTags(serverId: string, viewAs?: number | null): Promise<string[]> {
  const response = await apiClient.get<{ results: string[] }>(`/catalog/tags/${serverId}/`, {
    params: viewAsParam(viewAs),
  });
  return response.data.results ?? [];
}

/**
 * Переименовать общий тег «везде» (владелец узла или единственный автор тега).
 * Чужой тег → 403 `not_author`. Имена — в отображении текущего пользователя.
 */
export async function renameTag(
  serverId: string,
  data: { old: string; new: string },
): Promise<{ renamed: number }> {
  const response = await apiClient.post<{ renamed: number }>(
    `/catalog/tags/${serverId}/rename/`,
    data,
  );
  return response.data;
}

// ---------------------------------------------------------------------------
// Совместный доступ (contracts/shared-users.md §3.3)
// ---------------------------------------------------------------------------

/** `view_as` — владелец смотрит «как пользователь X» (только чтение). */
function viewAsParam(viewAs?: number | null): { view_as?: number } {
  return viewAs ? { view_as: viewAs } : {};
}

function normalizeGrant(grant: Grant): Grant {
  return { ...grant, server_id: String(grant.server_id) };
}

export async function fetchMe(): Promise<Me> {
  const response = await apiClient.get<Me>('/me/');
  return response.data;
}

export async function fetchGrants(
  params: { server_id?: string; storage_id?: string } = {},
): Promise<Grant[]> {
  const response = await apiClient.get<Grant[]>('/grants/', { params });
  return (response.data ?? []).map(normalizeGrant);
}

export async function fetchReceivedGrants(): Promise<Grant[]> {
  const response = await apiClient.get<Grant[]>('/grants/received/');
  return (response.data ?? []).map(normalizeGrant);
}

export async function createGrant(data: {
  server_id: string;
  storage_id: string;
  username: string;
  level: Grant['level'];
}): Promise<Grant> {
  const response = await apiClient.post<Grant>('/grants/', data);
  return normalizeGrant(response.data);
}

export async function updateGrant(id: number, level: Grant['level']): Promise<Grant> {
  const response = await apiClient.patch<Grant>(`/grants/${id}/`, { level });
  return normalizeGrant(response.data);
}

/** Отозвать (владелец) или отказаться от доступа (получатель). */
export async function deleteGrant(id: number): Promise<void> {
  await apiClient.delete(`/grants/${id}/`);
}

export async function fetchAliases(serverId: string): Promise<NameAlias[]> {
  const response = await apiClient.get<NameAlias[]>('/aliases/', {
    params: { server_id: serverId },
  });
  return (response.data ?? []).map((a) => ({ ...a, server_id: String(a.server_id) }));
}

/** «Переименовать для себя». 409 `alias_conflict` — имя уже занято. */
export async function putAlias(data: {
  server_id: string;
  canonical: string;
  alias: string;
}): Promise<NameAlias> {
  const response = await apiClient.put<NameAlias>('/aliases/', data);
  return { ...response.data, server_id: String(response.data.server_id) };
}

export async function deleteAlias(id: number): Promise<void> {
  await apiClient.delete(`/aliases/${id}/`);
}

// ---------------------------------------------------------------------------
// Сохранение данных файла (описание / теги / публичность)
// ---------------------------------------------------------------------------

export type FileInfoPayload =
  | {
      id: string;
      note?: string;
      tags?: string[];
      add_tags?: string[];
      is_public?: boolean;
      status?: 'active' | 'inactive';
      rotation?: number;
    }
  | {
      folder_path: string;
      filename: string;
      note?: string;
      tags?: string[];
      add_tags?: string[];
      is_public?: boolean;
      status?: 'active' | 'inactive';
      rotation?: number;
    };

export async function saveFileInfo(
  server: string,
  storage: string,
  data: FileInfoPayload,
): Promise<void> {
  await apiClient.post(`/storage/fileinfo/${server}/${storage}/`, data);
}

// ---------------------------------------------------------------------------
// Анализатор (статус воркера)
// ---------------------------------------------------------------------------

export async function fetchAnalyzerStats(serverId: string): Promise<AnalyzerStats> {
  const response = await apiClient.get<AnalyzerStats>(`/analyzer/${serverId}/stats`);
  return response.data;
}

export async function fetchAnalyzerQueue(
  serverId: string,
  params: AnalyzerQueueParams = {},
): Promise<AnalyzerQueuePage> {
  const response = await apiClient.get<AnalyzerQueuePage>(`/analyzer/${serverId}/queue`, {
    params,
  });
  return response.data;
}

export async function fetchAnalyzerFaces(
  serverId: string,
  scannedFileId: number,
): Promise<AnalyzerFace[]> {
  const response = await apiClient.get<AnalyzerFace[]>(
    `/analyzer/${serverId}/scanned-files/${scannedFileId}/faces`,
  );
  return response.data;
}

export async function fetchAnalyzerGeo(
  serverId: string,
  scannedFileId: number,
): Promise<AnalyzerGeo> {
  const response = await apiClient.get<AnalyzerGeo>(
    `/analyzer/${serverId}/scanned-files/${scannedFileId}/geo`,
  );
  return response.data;
}

export async function fetchAnalyzerFaceThumbnail(
  serverId: string,
  faceId: number,
): Promise<string> {
  const response = await apiClient.get<ArrayBuffer>(
    `/analyzer/${serverId}/faces/${faceId}/thumbnail`,
    { responseType: 'arraybuffer' },
  );
  const base64 = arrayBufferToBase64(response.data);
  return base64 ? `data:image/jpeg;base64,${base64}` : '';
}

export async function fetchClusters(
  serverId: string,
  params: ClustersParams = {},
): Promise<Page<FaceCluster>> {
  const response = await apiClient.get<Page<FaceCluster>>(
    `/analyzer/${serverId}/clusters`,
    { params },
  );
  return response.data;
}

export async function fetchPeople(
  serverId: string,
  params: PeopleParams = {},
): Promise<Page<PersonSummary>> {
  const response = await apiClient.get<Page<PersonSummary>>(`/analyzer/${serverId}/people`, {
    params,
  });
  return response.data;
}

export async function fetchPersonFaces(
  serverId: string,
  personId: string,
  params: { limit?: number; offset?: number } = {},
): Promise<Page<AnalyzerFace>> {
  const response = await apiClient.get<Page<AnalyzerFace>>(
    `/analyzer/${serverId}/people/${personId}/faces`,
    { params },
  );
  return response.data;
}

export async function fetchClusterFaces(
  serverId: string,
  clusterId: number,
  params: { limit?: number; offset?: number } = {},
): Promise<Page<AnalyzerFace>> {
  const response = await apiClient.get<Page<AnalyzerFace>>(
    `/analyzer/${serverId}/clusters/${clusterId}/faces`,
    { params },
  );
  return response.data;
}

export async function assignCluster(
  serverId: string,
  clusterId: number,
  body: { person_id: string; name: string; promote: boolean },
): Promise<void> {
  await apiClient.post(`/analyzer/${serverId}/clusters/${clusterId}/assign`, body);
}

export async function setClusterIgnored(
  serverId: string,
  clusterId: number,
  ignored: boolean,
): Promise<void> {
  const path = `/analyzer/${serverId}/clusters/${clusterId}/ignore`;
  if (ignored) {
    await apiClient.post(path);
  } else {
    await apiClient.delete(path);
  }
}

export async function fetchCandidates(
  serverId: string,
  personId: string,
  params: CandidatesParams = {},
): Promise<Page<CandidateCluster>> {
  const response = await apiClient.get<Page<CandidateCluster>>(
    `/analyzer/${serverId}/people/${personId}/candidates`,
    { params },
  );
  return response.data;
}

export async function rejectCluster(
  serverId: string,
  personId: string,
  clusterId: number,
): Promise<void> {
  await apiClient.post(
    `/analyzer/${serverId}/people/${personId}/reject-cluster/${clusterId}`,
  );
}

export async function patchFace(
  serverId: string,
  faceId: number,
  body: PatchFaceBody,
): Promise<void> {
  await apiClient.patch(`/analyzer/${serverId}/faces/${faceId}`, body);
}

export async function promoteCluster(
  serverId: string,
  clusterId: number,
  name: string,
): Promise<void> {
  await apiClient.post(`/analyzer/${serverId}/clusters/${clusterId}/promote`, { name });
}

export async function unpromoteCluster(
  serverId: string,
  clusterId: number,
): Promise<void> {
  await apiClient.post(`/analyzer/${serverId}/clusters/${clusterId}/unpromote`);
}

export async function promoteFace(
  serverId: string,
  faceId: number,
  name: string,
): Promise<void> {
  await apiClient.post(`/analyzer/${serverId}/faces/${faceId}/promote`, { name });
}

export async function unpromoteFace(serverId: string, faceId: number): Promise<void> {
  await apiClient.post(`/analyzer/${serverId}/faces/${faceId}/unpromote`);
}

// ---------------------------------------------------------------------------
// Альбомы
// ---------------------------------------------------------------------------

/** Результат пакетного добавления элементов в альбом. */
export interface BatchAddResult {
  added: AlbumItem[];
  skipped: string[];
  rejected?: string[]; // файлы из недоступных автору альбома хранилищ (shared-users §3.7)
}

/** `shared` — альбомы других пользователей на моих узлах (только чтение). */
export async function fetchAlbums(serverId?: string, shared = false): Promise<Album[]> {
  const params: Record<string, string> = {};
  if (serverId) params.server_id = serverId;
  if (shared) params.shared = '1';
  const response = await apiClient.get<Album[]>('/albums/', { params });
  // API отдаёт server_id числом, а тип Album.server_id объявлен строкой — приводим.
  return (response.data ?? []).map((a) => ({ ...a, server_id: String(a.server_id) }));
}

/** Один альбом: мой или альбом гостя на моём узле (`is_mine: false`). */
export async function fetchAlbum(id: string): Promise<Album> {
  const response = await apiClient.get<Album>(`/albums/${id}/`);
  return { ...response.data, server_id: String(response.data.server_id) };
}

export async function createAlbum(data: { server_id: string; name: string }): Promise<Album> {
  const response = await apiClient.post<Album>('/albums/', data);
  return { ...response.data, server_id: String(response.data.server_id) };
}

export async function updateAlbum(id: string, data: { name: string }): Promise<Album> {
  const response = await apiClient.patch<Album>(`/albums/${id}/`, data);
  return { ...response.data, server_id: String(response.data.server_id) };
}

export async function deleteAlbum(id: string): Promise<void> {
  await apiClient.delete(`/albums/${id}/`);
}

export async function fetchAlbumItems(albumId: string): Promise<AlbumItem[]> {
  const response = await apiClient.get<AlbumItem[]>(`/albums/${albumId}/items/`);
  return response.data ?? [];
}

export async function addAlbumItem(
  albumId: string,
  data: { catalog_file_id: string; type?: string },
): Promise<AlbumItem> {
  const response = await apiClient.post<AlbumItem>(`/albums/${albumId}/items/`, data);
  return response.data;
}

export async function addAlbumItems(
  albumId: string,
  items: { catalog_file_id: string; type?: string }[],
): Promise<BatchAddResult> {
  const response = await apiClient.post<BatchAddResult>(`/albums/${albumId}/items/batch/`, {
    items,
  });
  return response.data;
}

export async function updateAlbumItem(
  albumId: string,
  itemId: string,
  data: { sort_order: number },
): Promise<AlbumItem> {
  const response = await apiClient.patch<AlbumItem>(
    `/albums/${albumId}/items/${itemId}/`,
    data,
  );
  return response.data;
}

export async function deleteAlbumItem(albumId: string, itemId: string): Promise<void> {
  await apiClient.delete(`/albums/${albumId}/items/${itemId}/`);
}

export async function createShareLink(
  albumId: string,
  data: { expires_at?: string | null } = {},
): Promise<ShareLink> {
  const response = await apiClient.post<ShareLink>(`/albums/${albumId}/share/`, data);
  return response.data;
}

export async function fetchShareLinks(albumId: string): Promise<ShareLink[]> {
  const response = await apiClient.get<ShareLink[]>(`/albums/${albumId}/share/`);
  return response.data ?? [];
}

export async function revokeShareLink(albumId: string, token: string): Promise<void> {
  await apiClient.delete(`/albums/${albumId}/share/${token}/`);
}

/**
 * Публичная страница альбома (без JWT). Обычный axios, не apiClient:
 * 401/404 не должен вызывать редирект на /login.
 */
export async function fetchPublicAlbum(token: string): Promise<PublicAlbum> {
  const response = await axios.get<PublicAlbum>(`${BASE_URL}/s/${token}`);
  return response.data;
}

// ---------------------------------------------------------------------------
// Ключи TanStack Query
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Места (contracts/places.md)
// ---------------------------------------------------------------------------

export async function fetchPlaces(
  serverId: string,
  params: PlacesParams = {},
): Promise<Page<PlaceWithFiles>> {
  const response = await apiClient.get<Page<PlaceWithFiles>>(`/analyzer/${serverId}/places`, {
    params,
  });
  return response.data;
}

export async function searchPlaces(
  serverId: string,
  q: string,
  level?: PlaceLevel,
): Promise<PlaceSearchItem[]> {
  const response = await apiClient.get<{ items: PlaceSearchItem[] }>(
    `/analyzer/${serverId}/places/search`,
    { params: { q, level, limit: 20 } },
  );
  return response.data.items;
}

export async function fetchPlace(serverId: string, placeId: number): Promise<PlaceDetail> {
  const response = await apiClient.get<PlaceDetail>(`/analyzer/${serverId}/places/${placeId}`);
  return response.data;
}

export async function fetchPlaceFiles(
  serverId: string,
  placeId: number,
  params: { limit?: number; offset?: number } = {},
): Promise<Page<PlaceFile>> {
  const response = await apiClient.get<Page<PlaceFile>>(
    `/analyzer/${serverId}/places/${placeId}/files`,
    { params },
  );
  return response.data;
}

export async function fetchCatalogFilePlaces(
  serverId: string,
  catalogFileId: string,
): Promise<FilePlaces> {
  const response = await apiClient.get<FilePlaces>(
    `/analyzer/${serverId}/catalog-files/${catalogFileId}/places`,
  );
  return response.data;
}

// Анализатор принимает не больше 1000 файлов за запрос.
const FILES_BATCH_SIZE = 1000;

/** Выбор файлов для анализатора: id анализатора, id каталога или пути хранилища. */
export type FilesSelectionBody =
  | { scanned_file_ids: number[] }
  | { catalog_file_ids: string[] }
  | { storage_id: string; folder_path: string; filenames: string[] };

/** Делит выбор на части по FILES_BATCH_SIZE файлов. */
function chunkSelection(selection: FilesSelectionBody): FilesSelectionBody[] {
  const chunks: FilesSelectionBody[] = [];
  const slice = <T,>(items: T[], make: (part: T[]) => FilesSelectionBody) => {
    for (let start = 0; start < items.length; start += FILES_BATCH_SIZE) {
      chunks.push(make(items.slice(start, start + FILES_BATCH_SIZE)));
    }
  };
  if ('scanned_file_ids' in selection) {
    slice(selection.scanned_file_ids, (part) => ({ scanned_file_ids: part }));
  } else if ('catalog_file_ids' in selection) {
    slice(selection.catalog_file_ids, (part) => ({ catalog_file_ids: part }));
  } else {
    slice(selection.filenames, (part) => ({ ...selection, filenames: part }));
  }
  return chunks;
}

async function putForSelection(
  serverId: string,
  path: string,
  selection: FilesSelectionBody,
  payload: Record<string, unknown>,
): Promise<{ updated: number; skipped: number }> {
  let updated = 0;
  let skipped = 0;
  for (const chunk of chunkSelection(selection)) {
    const response = await apiClient.put<{ updated: number; skipped?: number }>(
      `/analyzer/${serverId}/${path}`,
      { ...chunk, ...payload },
    );
    updated += response.data.updated;
    skipped += response.data.skipped ?? 0;
  }
  return { updated, skipped };
}

/** Ручные места файлов (каждое с предками). `[]` — вернуть авторасчёт.
 * Файлы, не известные анализатору, пропускаются (`skipped`). */
export function setFilesPlaces(
  serverId: string,
  selection: FilesSelectionBody,
  placeIds: number[],
): Promise<{ updated: number; skipped: number }> {
  return putForSelection(serverId, 'scanned-files/places', selection, { place_ids: placeIds });
}

/** Ручная дата съёмки: 'YYYY-MM-DD' | 'YYYY-MM' | 'YYYY' | 'YYYY-YYYY'; null — авторасчёт. */
export function setFilesDate(
  serverId: string,
  selection: FilesSelectionBody,
  date: string | null,
): Promise<{ updated: number; skipped: number }> {
  return putForSelection(serverId, 'scanned-files/dates', selection, { date });
}

/** Места и люди файлов одним запросом (индикация на карточках). */
export async function fetchFileAnnotations(
  serverId: string,
  body: FilesSelectionBody,
): Promise<FileAnnotations[]> {
  const response = await apiClient.post<{ items: FileAnnotations[] }>(
    `/analyzer/${serverId}/scanned-files/annotations`,
    body,
  );
  return response.data.items;
}

export const queryKeys = {
  servers: ['servers'] as const,
  storages: (serverId?: string) => ['storages', serverId ?? 'all'] as const,
  main: ['main'] as const,
  serversContent: ['serversContent'] as const,
  folderContent: (
    server: string,
    storage: string,
    folderPath: string,
    page: number,
    viewAs?: number | null,
    media?: MediaFilterValue,
  ) => ['folderContent', server, storage, folderPath, page, viewAs ?? null, media ?? 'all'] as const,
  folderCollage: (server: string, storage: string, folder: string) =>
    ['folderCollage', server, storage, folder] as const,
  catalogContent: (
    serverId: string,
    storageId: string,
    params: RequestParams,
    viewAs?: number | null,
  ) => ['catalogContent', serverId, storageId, params, viewAs ?? null] as const,
  tags: (serverId: string, viewAs?: number | null) => ['tags', serverId, viewAs ?? null] as const,
  me: ['me'] as const,
  grants: (params: { server_id?: string; storage_id?: string } = {}) =>
    ['grants', params] as const,
  receivedGrants: ['grants', 'received'] as const,
  aliases: (serverId: string) => ['aliases', serverId] as const,
  analyzerStats: (serverId: string) => ['analyzerStats', serverId] as const,
  analyzerQueue: (serverId: string, params: AnalyzerQueueParams) =>
    ['analyzerQueue', serverId, params] as const,
  analyzerFaces: (serverId: string, scannedFileId: number) =>
    ['analyzerFaces', serverId, scannedFileId] as const,
  analyzerGeo: (serverId: string, scannedFileId: number) =>
    ['analyzerGeo', serverId, scannedFileId] as const,
  analyzerFaceThumbnail: (serverId: string, faceId: number) =>
    ['analyzerFaceThumbnail', serverId, faceId] as const,
  clusters: (serverId: string, params: ClustersParams) =>
    ['clusters', serverId, params] as const,
  people: (serverId: string, params: PeopleParams) =>
    ['people', serverId, params] as const,
  personFaces: (serverId: string, personId: string, params: { limit?: number; offset?: number }) =>
    ['personFaces', serverId, personId, params] as const,
  clusterFaces: (serverId: string, clusterId: number, params: { limit?: number; offset?: number }) =>
    ['clusterFaces', serverId, clusterId, params] as const,
  candidates: (serverId: string, personId: string, params: CandidatesParams) =>
    ['candidates', serverId, personId, params] as const,
  albums: (serverId?: string, shared = false) =>
    ['albums', serverId ?? 'all', shared ? 'shared' : 'mine'] as const,
  album: (albumId: string) => ['albums', 'detail', albumId] as const,
  albumItems: (albumId: string) => ['albumItems', albumId] as const,
  shareLinks: (albumId: string) => ['shareLinks', albumId] as const,
  publicAlbum: (token: string) => ['publicAlbum', token] as const,
  places: (serverId: string, params: PlacesParams) => ['places', serverId, params] as const,
  place: (serverId: string, placeId: number) => ['places', serverId, 'detail', placeId] as const,
  placeFiles: (serverId: string, placeId: number, params: { limit?: number; offset?: number }) =>
    ['places', serverId, 'files', placeId, params] as const,
  placeSearch: (serverId: string, q: string) => ['placeSearch', serverId, q] as const,
  catalogFilePlaces: (serverId: string, catalogFileId: string) =>
    ['places', serverId, 'catalogFile', catalogFileId] as const,
  fileAnnotations: (serverId: string, body: FilesSelectionBody) =>
    ['fileAnnotations', serverId, body] as const,
};
