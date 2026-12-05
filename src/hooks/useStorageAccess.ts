import { useQuery } from '@tanstack/react-query';
import { fetchGrants, fetchStorages, queryKeys } from '../api';
import type { AccessLevel, UserBrief } from '../types/models';

/**
 * Мой уровень доступа к хранилищу (shared-users §3.4) и, для владельца, список
 * пользователей с доступом (для «смотреть как»).
 */
export function useStorageAccess(serverId: string, storageId: string) {
  const enabled = Boolean(serverId && storageId);
  const storagesQuery = useQuery({
    queryKey: queryKeys.storages(serverId),
    queryFn: () => fetchStorages(serverId),
    enabled,
  });
  const storage = (storagesQuery.data ?? []).find((s) => s.id === storageId);
  // Пока не знаем — считаем владельцем, как и раньше (API всё равно проверит права).
  const access: AccessLevel = storage?.access ?? 'owner';
  const isOwner = access === 'owner';

  const grantsParams = { server_id: serverId, storage_id: storageId };
  const grantsQuery = useQuery({
    queryKey: queryKeys.grants(grantsParams),
    queryFn: () => fetchGrants(grantsParams),
    enabled: enabled && isOwner && Boolean(storage),
  });
  const viewers: UserBrief[] = (grantsQuery.data ?? []).map((g) => g.grantee);

  return {
    access,
    isOwner,
    ownerUsername: storage?.owner_username ?? null,
    viewers,
  };
}
