import { useEffect, useRef, type ReactNode } from 'react';
import { Box, Dialog, IconButton, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import RotateLeftIcon from '@mui/icons-material/RotateLeft';
import RotateRightIcon from '@mui/icons-material/RotateRight';
import { fileUrl, isImageType, isVideoType } from '../utils/media';
import type { FileObject } from '../types/models';

interface LightboxProps {
  open: boolean;
  files: FileObject[];
  index: number;
  server?: string;
  storage?: string;
  folderPath?: string;
  /** Готовый URL файла (например, подписанный) — если задан, берётся вместо fileUrl(). */
  getSrc?: (file: FileObject, index: number) => string;
  /** Доп. информация о текущем файле внизу (например, места). */
  renderInfo?: (file: FileObject, index: number) => ReactNode;
  /** Поворот фото (0/90/180/270) — если задан, показываются кнопки поворота. */
  onRotate?: (file: FileObject, rotation: number) => void;
  onClose: () => void;
  onIndexChange: (index: number) => void;
}

const SWIPE_THRESHOLD = 50;

export default function Lightbox({
  open,
  files,
  index,
  server,
  storage,
  folderPath = '',
  getSrc,
  renderInfo,
  onRotate,
  onClose,
  onIndexChange,
}: LightboxProps) {
  const current = files[index];
  const touchStartX = useRef<number | null>(null);

  const src = current
    ? getSrc
      ? getSrc(current, index)
      : fileUrl(server ?? '', storage ?? '', current, folderPath)
    : '';
  const caption = current ? current.name || current.note || '' : '';
  const info = current && renderInfo ? renderInfo(current, index) : null;
  const video = Boolean(current && isVideoType(current.type));
  const rotatable = Boolean(onRotate && current && isImageType(current.type));

  const rotate = (delta: number) => {
    if (!current || !onRotate) return;
    onRotate(current, ((current.rotation ?? 0) + delta + 360) % 360);
  };

  const prev = () => {
    if (files.length > 1) onIndexChange((index - 1 + files.length) % files.length);
  };
  const next = () => {
    if (files.length > 1) onIndexChange((index + 1) % files.length);
  };

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      // Ввод в полях поверх просмотра (например, поиск места) — не листаем.
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) {
        return;
      }
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowLeft') prev();
      else if (event.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  const navButton = {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    color: '#fff',
    bgcolor: 'rgba(0,0,0,0.4)',
    zIndex: 2,
    '&:hover': { bgcolor: 'rgba(0,0,0,0.6)' },
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen
      slotProps={{ paper: { sx: { bgcolor: '#000', m: 0, p: 0, maxWidth: '100vw', maxHeight: '100dvh' } } }}
    >
      <Box
        onTouchStart={(event) => {
          touchStartX.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          if (touchStartX.current == null) return;
          const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
          const dx = endX - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(dx) < SWIPE_THRESHOLD) return;
          if (dx > 0) prev();
          else next();
        }}
        sx={{
          position: 'relative',
          width: '100vw',
          height: '100dvh',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {current && video && (
          <video
            key={src}
            src={src}
            controls
            autoPlay
            playsInline
            style={{ maxWidth: '100vw', maxHeight: '100dvh' }}
          />
        )}
        {current && !video && (
          <img
            src={src}
            alt={caption || ''}
            style={{ maxWidth: '100vw', maxHeight: '100dvh', objectFit: 'contain' }}
          />
        )}

        <IconButton onClick={onClose} sx={{ position: 'absolute', top: 8, right: 8, color: '#fff', bgcolor: 'rgba(0,0,0,0.4)', zIndex: 2 }} aria-label="Закрыть">
          <CloseIcon />
        </IconButton>

        {rotatable && (
          <Box sx={{ position: 'absolute', top: 8, left: 8, display: 'flex', gap: 1, zIndex: 2 }}>
            <IconButton
              onClick={() => rotate(-90)}
              sx={{ color: '#fff', bgcolor: 'rgba(0,0,0,0.4)', '&:hover': { bgcolor: 'rgba(0,0,0,0.6)' } }}
              aria-label="Повернуть влево"
            >
              <RotateLeftIcon />
            </IconButton>
            <IconButton
              onClick={() => rotate(90)}
              sx={{ color: '#fff', bgcolor: 'rgba(0,0,0,0.4)', '&:hover': { bgcolor: 'rgba(0,0,0,0.6)' } }}
              aria-label="Повернуть вправо"
            >
              <RotateRightIcon />
            </IconButton>
          </Box>
        )}

        {files.length > 1 && (
          <IconButton onClick={prev} sx={{ left: 8, ...navButton }} aria-label="Предыдущее">
            <ChevronLeftIcon />
          </IconButton>
        )}

        {files.length > 1 && (
          <IconButton onClick={next} sx={{ right: 8, ...navButton }} aria-label="Следующее">
            <ChevronRightIcon />
          </IconButton>
        )}

        {(caption || info) && (
          <Box
            sx={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              px: 2,
              py: 1,
              bgcolor: 'rgba(0,0,0,0.4)',
              zIndex: 2,
            }}
          >
            {caption && (
              <Typography variant="body2" sx={{ color: '#fff', textAlign: 'center' }}>
                {caption}
              </Typography>
            )}
            {info}
          </Box>
        )}
      </Box>
    </Dialog>
  );
}
