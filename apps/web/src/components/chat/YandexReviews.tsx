import { useId, useRef, useState } from 'react';
import styles from './chat.module.css';

interface YandexReviewsProps {
  organizationId: string;
  placeName: string;
  address: string;
}

export function YandexReviews({
  organizationId,
  placeName,
  address,
}: YandexReviewsProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const label = address ? `${placeName}, ${address}` : placeName;
  const widgetUrl = `https://yandex.ru/maps-reviews-widget/${encodeURIComponent(organizationId)}?comments`;

  return (
    <div className={styles.reviews}>
      <button
        className="btn-ghost"
        type="button"
        aria-haspopup="dialog"
        aria-label={`Отзывы на Яндексе: ${label}`}
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        Отзывы на Яндексе
      </button>
      <dialog
        ref={dialog}
        className={styles.reviewsDialog}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
      >
        <header className={styles.reviewsHeader}>
          <div>
            <h2 id={titleId}>Отзывы на Яндексе · {placeName}</h2>
            {address && <p className="muted">{address}</p>}
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => dialog.current?.close()}
          >
            Закрыть
          </button>
        </header>
        {open && (
          <iframe
            className={styles.reviewsFrame}
            src={widgetUrl}
            title={`Отзывы на Яндексе: ${label}`}
          />
        )}
        <a
          className={styles.reviewsSource}
          href={widgetUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Открыть отзывы на Яндексе
        </a>
      </dialog>
    </div>
  );
}
