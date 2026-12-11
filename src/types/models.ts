// Модели данных фронтенда. Имена полей совпадают с именами в ответах API.
// См. docs/DATA_MODELS.md.

export interface Server {
  id: string; // числовой id в реестре API (приходит числом, приводится к строке)
  name: string;
  url: string;
  // поля can_add / analyzer_url API возвращает, но фронт их не использует
  can_add?: boolean;
  analyzer_url?: string | null;
}

export interface Storage {
  server_id: string;
  id: string; // UUID хранилища
  name: string;
  path: string;
  server_name?: string;
  server_url?: string;
  // shared-users: уровень доступа текущего пользователя и владелец (для чужих)
  access?: AccessLevel;
  owner_username?: string | null;
}

/** Уровень доступа к хранилищу (contracts/shared-users.md §3.4). */
export type AccessLevel = 'owner' | 'annotate' | 'view';

/** Может ли пользователь с этим уровнем менять теги/описания/лица/альбомы. */
export function canAnnotate(access?: AccessLevel | null): boolean {
  return access == null || access === 'owner' || access === 'annotate';
}

/** Владелец ли (поле отсутствует у старого API — считаем владельцем). */
export function isOwnerAccess(access?: AccessLevel | null): boolean {
  return access == null || access === 'owner';
}

export interface UserBrief {
  id: number;
  username: string;
}

export interface Me extends UserBrief {
  public_id: string;
}

/** Доступ к хранилищу, выданный владельцем пользователю (§3.3). */
export interface Grant {
  id: number;
  server_id: string;
  server_name: string;
  server_has_analyzer?: boolean;
  storage_id: string;
  storage_name: string | null;
  owner: UserBrief;
  grantee: UserBrief;
  level: 'view' | 'annotate';
  created_at: string;
}

/** Личное переименование тега/имени человека в пространстве владельца узла. */
export interface NameAlias {
  id: number;
  server_id: string;
  canonical: string;
  alias: string;
}

export interface Option {
  value: string;
  title: string;
}

export interface Count {
  direct: number;
  total: number;
}

export interface EmojiCount {
  name: 'heart' | 'ok' | 'fire';
  quantity: number;
}

/**
 * Папка. В зависимости от источника часть полей может отсутствовать:
 * - верхний уровень (root) в `/storage/...` и элементы `/servers_content/`
 *   — это `StorageFolder` (есть storage_id, storage_name, path);
 * - вложенные папки в `/storage/...` — обычные `Folder`, API добавляет только
 *   server_id и storage_id (path/storage_name отсутствуют).
 */
export interface Folder {
  name: string;
  time: string | null;
  size: number;
  folders_count: Count;
  files_count: Count;
  folders?: Folder[];
  files?: FileObject[];
  storage_id?: string;
  storage_name?: string;
  path?: string;
  created_by?: string;
  server_id?: string;
  server_name?: string;
  server_url?: string;
  access?: AccessLevel;
  owner_username?: string | null;
  // вычисляется фронтом
  image_url?: string;
  collage_url?: string;
}

/** Фильтр по типу медиа: всё / только фото / только видео. */
export type MediaFilterValue = 'all' | 'photo' | 'video';

/** Файл — элемент каталога или списка файлов хранилища. */
export interface FileObject {
  // Файл напрямую из хранилища (есть name), либо из каталога (есть id)
  name?: string | null;
  id?: string | null;
  type: string;
  full_path?: string;
  size: number;
  /** Ручной поворот фото (0/90/180/270), применяется сервером при отдаче. */
  rotation?: number;
  /** Длительность видео в секундах (с сервера, ffprobe). */
  duration?: number | null;
  created_at?: string; // файл из каталога
  created?: string; // файл из хранилища (см. схему StorageFile сервиса)
  group?: string;
  note?: string | null;
  note_is_personal?: boolean; // описание — личное (видно только мне), shared-users §4.4
  is_public?: boolean;
  tags?: string[];
  emoji?: EmojiCount[];
  user_id?: string;
  user_name?: string;
  storage_id?: string;
  server_id?: string;
}

/** Элемент каталога на главной странице (`GET /main/`). */
export interface CatalogObject {
  id: string;
  server_id?: string;
  note?: string | null;
  size: number;
  type: string;
  tags: string[];
  emoji: EmojiCount[];
  created_at?: string;
  is_public?: boolean;
}

export interface PaginationInfo {
  page: number;
  per_page: number;
  items: number;
}

export interface RequestParams {
  page: number;
  per_page: number;
  date_filter: boolean; // только клиентский флаг, на бэкенд не уходит
  date_from: string;
  date_to: string;
  search: string;
  tags: string[];
  public: boolean | null; // null = не фильтровать
  media: MediaFilterValue;
  sort: string;
  sort_direction: string;
}

export function defaultCatalogRequest(): RequestParams {
  const today = new Date();
  const dateTo = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate(),
  ).padStart(2, '0')}`;
  return {
    page: 1,
    per_page: 10,
    date_filter: false,
    date_from: '',
    date_to: dateTo,
    search: '',
    tags: [],
    public: null,
    media: 'all',
    sort: '',
    sort_direction: '',
  };
}
