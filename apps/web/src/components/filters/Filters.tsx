'use client';

import type { SubmitEvent } from 'react';
import {
  CATEGORY_LABELS,
  PLACE_CATEGORIES,
  PlaceCategorySchema,
  type SearchPlacesParams,
} from '@tuda-suda/contracts';
import { Icon } from '@/components/Icon';
import styles from './Filters.module.css';

const CUISINES = [
  ['georgian', 'Грузинская'],
  ['italian', 'Итальянская'],
  ['japanese', 'Японская'],
  ['russian', 'Русская'],
  ['uzbek', 'Узбекская'],
] as const;

interface FiltersProps {
  loading: boolean;
  onApply: (
    filters: Pick<
      SearchPlacesParams,
      'category' | 'cuisine' | 'maxBudget' | 'minRating' | 'accessible' | 'kidsFriendly'
    >,
  ) => void;
}

export function Filters({ loading, onApply }: FiltersProps) {
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const category = PlaceCategorySchema.safeParse(form.get('category'));
    const cuisine = form.get('cuisine');
    const maxBudget = form.get('maxBudget');
    const minRating = form.get('minRating');

    onApply({
      category: category.success ? category.data : undefined,
      cuisine: typeof cuisine === 'string' && cuisine ? cuisine : undefined,
      maxBudget: maxBudget ? Number(maxBudget) : undefined,
      minRating: minRating ? Number(minRating) : undefined,
      accessible: form.has('accessible') || undefined,
      kidsFriendly: form.has('kidsFriendly') || undefined,
    });
  }

  return (
    <details className={styles.panel}>
      <summary className={styles.summary}>
        <Icon name="sliders" /> Фильтры <span><Icon name="chevron" /></span>
      </summary>
      <form className={`${styles.form} enter`} onSubmit={handleSubmit}>
        <label className={styles.field}>
          Категория
          <select className="input" name="category" defaultValue="">
            <option value="">Любая категория</option>
            {PLACE_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {CATEGORY_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          Кухня
          <select className="input" name="cuisine" defaultValue="">
            <option value="">Любая кухня</option>
            {CUISINES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.numbers}>
          <label className={styles.field}>
            Чек до, ₽
            <input
              className="input"
              type="number"
              name="maxBudget"
              min="1"
              step="1"
            />
          </label>
          <label className={styles.field}>
            Рейтинг от
            <select className="input" name="minRating" defaultValue="">
              <option value="">Любой рейтинг</option>
              <option value="4">4,0</option>
              <option value="4.5">4,5</option>
            </select>
          </label>
        </div>
        <label className={styles.check}>
          <input type="checkbox" name="accessible" />
          Доступная среда
        </label>
        <label className={styles.check}>
          <input type="checkbox" name="kidsFriendly" />
          Подходит для детей
        </label>
        <button className="btn" type="submit" disabled={loading}>
          Применить
        </button>
      </form>
    </details>
  );
}
