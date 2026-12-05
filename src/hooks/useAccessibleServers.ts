import { useQuery } from '@tanstack/react-query';
import { fetchReceivedGrants, fetchServers, queryKeys } from '../api';
import type { AccessLevel } from '../types/models';

/** Узел, доступный пользователю: свой или чужой по грантам (shared-users §6). */
export interface AccessibleServer {
  id: string;
  name: string;
  hasAnalyzer: boolean;
  access: AccessLevel; // owner / annotate / view (максимум по грантам узла)
  ownerUsername: string | null;
}

/** Свои узлы + узлы, на хранилища которых мне выдан доступ. */
export function useAccessibleServers() {
  const serversQuery = useQuery({ queryKey: queryKeys.servers, queryFn: fetchServers });
  const grantsQuery = useQuery({
    queryKey: queryKeys.receivedGrants,
    queryFn: fetchReceivedGrants,
  });

  const servers: AccessibleServer[] = (serversQuery.data ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    hasAnalyzer: Boolean(s.analyzer_url),
    access: 'owner',
    ownerUsername: null,
  }));
  const own = new Set(servers.map((s) => s.id));
  const shared = new Map<string, AccessibleServer>();
  for (const grant of grantsQuery.data ?? []) {
    if (own.has(grant.server_id)) continue;
    const existing = shared.get(grant.server_id);
    const access: AccessLevel =
      existing?.access === 'annotate' || grant.level === 'annotate' ? 'annotate' : 'view';
    shared.set(grant.server_id, {
      id: grant.server_id,
      name: grant.server_name,
      hasAnalyzer: Boolean(grant.server_has_analyzer),
      access,
      ownerUsername: grant.owner.username,
    });
  }

  return {
    servers: [...servers, ...shared.values()],
    isLoading: serversQuery.isLoading || grantsQuery.isLoading,
    isError: serversQuery.isError,
  };
}

/** Подпись узла в селекторах: «home» или «home (от sergey)». */
export function serverLabel(server: AccessibleServer): string {
  return server.ownerUsername ? `${server.name} (от ${server.ownerUsername})` : server.name;
}
