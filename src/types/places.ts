// «Места» (contracts/places.md §5): страна → регион → город.

export type PlaceLevel = 'country' | 'region' | 'city';
export type PlaceSource = 'auto' | 'manual';

export interface Place {
  place_id: number;
  level: PlaceLevel;
  name_ru: string | null;
  name_en: string;
  country_code: string;
  parent_id: number | null;
}

export interface PlaceWithFiles extends Place {
  files_count: number;
  cover: { scanned_file_id: number; catalog_file_id: string | null };
}

export interface PlaceDetail extends Place {
  ancestors: Place[];
}

export interface PlaceSearchItem extends Place {
  path: string;
}

export interface PlaceFile {
  scanned_file_id: number;
  catalog_file_id: string | null;
  kind: 'image' | 'video' | 'other';
  taken_at: string | null;
  source: PlaceSource;
}

export interface FilePlace extends Place {
  source: PlaceSource;
}

export interface FilePlaces {
  items: FilePlace[];
  manual: boolean;
}

/** Краткая ссылка на лицо для кружка-thumbnail на карточке. */
export interface FaceRef {
  id: number;
  person_id: string | null;
  person_name: string | null;
  has_crop: boolean;
}

/** Дата съёмки: интервал с точностью (contracts/places.md §10). */
export interface MediaDate {
  date_from: string; // YYYY-MM-DD
  date_to: string;
  taken_at: string | null; // локальное время без пояса
  precision: 'datetime' | 'day' | 'month' | 'year' | 'years';
  source: 'manual' | 'exif' | 'filename' | 'folder';
}

/** Аннотации файла для карточки: места, люди (лица), дата съёмки. */
export interface FileAnnotations {
  scanned_file_id: number;
  catalog_file_id: string | null;
  filename: string;
  places: FilePlace[];
  faces: FaceRef[];
  faces_count: number;
  date: MediaDate | null;
}

export interface PlacesParams {
  level?: PlaceLevel;
  parent_id?: number;
  limit?: number;
  offset?: number;
}

/** Имя места для показа: русское, иначе английское. */
export function placeName(place: Pick<Place, 'name_ru' | 'name_en'>): string {
  return place.name_ru || place.name_en;
}

/**
 * Места файла без повторов имени подряд: «Буэнос-Айрес (регион) → Буэнос-Айрес (город)»
 * показываем одним чипом — более точным местом. Ожидает порядок страна → регион → город.
 */
export function dedupePlaces<T extends Pick<Place, 'name_ru' | 'name_en'>>(places: T[]): T[] {
  const result: T[] = [];
  for (const place of places) {
    const last = result[result.length - 1];
    if (last && placeName(last).toLocaleLowerCase() === placeName(place).toLocaleLowerCase()) {
      result[result.length - 1] = place;
    } else {
      result.push(place);
    }
  }
  return result;
}
