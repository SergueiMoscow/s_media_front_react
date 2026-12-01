export interface PoolFailure<T> {
  item: T;
  error: unknown;
}

export interface PoolResult<T> {
  ok: T[];
  failed: PoolFailure<T>[];
}

/**
 * Выполняет `worker` для каждого элемента с ограничением параллелизма (`limit`).
 * Не падает на первой ошибке: успешные попадают в `ok`, упавшие — в `failed`.
 * Если задан `shouldStop` и он вернул `true` для ошибки, новые задачи больше не
 * выдаются (уже запущенные завершаются), что позволяет останавливать очередь,
 * например, при первой ошибке `403`.
 */
export async function runPool<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
  onProgress?: (done: number, total: number) => void,
  shouldStop?: (error: unknown) => boolean,
): Promise<PoolResult<T>> {
  const ok: T[] = [];
  const failed: PoolFailure<T>[] = [];
  const total = items.length;
  const concurrency = Math.max(1, limit);

  let nextIndex = 0;
  let completed = 0;
  let stopped = false;

  const run = async (): Promise<void> => {
    while (!stopped) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= total) return;

      const item = items[index];
      try {
        await worker(item);
        ok.push(item);
      } catch (error) {
        failed.push({ item, error });
        if (shouldStop?.(error)) {
          stopped = true;
        }
      } finally {
        completed += 1;
        onProgress?.(completed, total);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => run()));

  return { ok, failed };
}
