import axios from 'axios';
import { errorMessageFromResponse } from '../api/client';

/** Код ошибки из ответа API/сервиса (`error_code`, `error.error_code`, `errors[0].code`). */
export function errorCode(error: unknown): string | null {
  if (!axios.isAxiosError(error)) return null;
  const data = error.response?.data as Record<string, unknown> | undefined;
  if (!data || typeof data !== 'object') return null;
  if (typeof data.error_code === 'string') return data.error_code;
  const nested = data.error as Record<string, unknown> | undefined;
  if (nested && typeof nested.error_code === 'string') return nested.error_code;
  const errors = data.errors as { code?: string; detail?: string }[] | undefined;
  if (Array.isArray(errors) && errors[0]) return errors[0].detail || errors[0].code || null;
  if (typeof data.detail === 'string') return data.detail;
  return null;
}

const MESSAGES: Record<string, string> = {
  alias_conflict: 'Такое имя уже занято',
  alias_equals_canonical: 'Новое имя совпадает с общим',
  owner_renames_base: 'Владелец переименовывает «везде»',
  invalid_name: 'Некорректное имя',
  not_author: 'Переименовать везде может только владелец или единственный автор тега',
  user_not_found: 'Пользователь не найден',
  self_grant: 'Нельзя выдать доступ самому себе',
  grant_exists: 'У пользователя уже есть доступ к этому хранилищу',
  invalid_level: 'Некорректный уровень доступа',
  not_allowed: 'Недостаточно прав',
  file_not_accessible: 'Файл недоступен автору альбома',
};

/** Человекочитаемое сообщение об ошибке с учётом кодов shared-users. */
export function sharingErrorMessage(error: unknown, fallback = 'Ошибка'): string {
  const code = errorCode(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  if (axios.isAxiosError(error)) {
    const message = errorMessageFromResponse(error.response?.data);
    if (message && message !== 'Неизвестная ошибка') return message;
  }
  return fallback;
}

export const LEVEL_LABELS: Record<string, string> = {
  owner: 'владелец',
  annotate: 'разметка',
  view: 'просмотр',
};

/** `?as=<user_id>` в адресе страницы — «смотреть как» (только для владельца). */
export function parseViewAs(raw: string | null): number | null {
  const value = Number(raw);
  return raw && Number.isInteger(value) && value > 0 ? value : null;
}
