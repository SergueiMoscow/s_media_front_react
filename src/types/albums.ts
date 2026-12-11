// Типы для альбомов и шаринга по ссылке.
// См. contracts/albums-share-by-link.md, §5 (формы ответов).

export interface Album {
  id: string;
  server_id: string; // числовой id узла в реестре API (приводится к строке)
  name: string;
  created_at: string;
  updated_at: string;
  items_count: number;
  owner_username?: string; // автор альбома (shared-users §3.7)
  is_mine?: boolean; // false — альбом гостя на моём узле, только чтение
}

export interface AlbumItem {
  id: string;
  catalog_file_id: string;
  type: string | null; // снапшот расширения, подсказка для отображения
  note: string | null; // живое описание из s_media_service (см. контракт §5)
  tags: string[]; // живые теги из s_media_service (см. контракт §5)
  duration?: number | null; // длительность видео в секундах (живая, из s_media_service)
  sort_order: number;
  added_at: string;
}

export interface ShareLink {
  token: string;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface PublicAlbumItem {
  catalog_file_id: string;
  type: string | null;
  note: string | null; // живое описание из s_media_service (см. контракт §5)
  tags: string[]; // живые теги из s_media_service (см. контракт §5)
  duration?: number | null; // длительность видео в секундах (живая, из s_media_service)
  preview_url: string;
  file_url: string;
}

export interface PublicAlbum {
  album: { name: string };
  items: PublicAlbumItem[];
}
