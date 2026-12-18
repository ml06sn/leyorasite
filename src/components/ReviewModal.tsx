import React, { useEffect, useState } from 'react';
import { Star, X } from 'lucide-react';
import { Tour, Train } from '../types/travel';
import { useAuth } from '../contexts/AuthContext';

interface ReviewModalProps {
  isOpen: boolean;
  initialTour?: Tour | null;
  initialTrain?: Train | null;
  initialClass?: string;
  tours: Tour[];
  trains: Train[];
  onClose: () => void;
  onSubmitted: () => void;
}

export function ReviewModal({
  isOpen,
  initialTour,
  initialTrain,
  initialClass = 'economy',
  tours,
  trains,
  onClose,
  onSubmitted,
}: ReviewModalProps) {
  const { apiFetch, profile, openAuthModal } = useAuth();
  const [targetKey, setTargetKey] = useState<string>(
    initialTour
      ? `tour:${initialTour.id}`
      : initialTrain
      ? `train:${initialTrain.id}`
      : tours[0]
      ? `tour:${tours[0].id}`
      : trains[0]
      ? `train:${trains[0].id}`
      : ''
  );
  const [rating, setRating] = useState(5);
  const [tripClass, setTripClass] = useState(initialClass === 'luxury' ? 'luxury' : 'economy');
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!targetKey) {
      if (initialTour) setTargetKey(`tour:${initialTour.id}`);
      else if (initialTrain) setTargetKey(`train:${initialTrain.id}`);
      else if (tours[0]) setTargetKey(`tour:${tours[0].id}`);
      else if (trains[0]) setTargetKey(`train:${trains[0].id}`);
    }
  }, [initialTour, initialTrain, tours, trains, targetKey]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!profile) {
      openAuthModal('login');
      return;
    }

    const [kind, idStr] = targetKey.split(':');
    setBusy(true);
    try {
      await apiFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          tourId: kind === 'tour' ? Number(idStr) : null,
          trainId: kind === 'train' ? Number(idStr) : null,
          rating,
          title,
          comment,
          tripClass,
        }),
      });
      setTitle('');
      setComment('');
      onSubmitted();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Не удалось опубликовать отзыв.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Отзыв о путешествии
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg"
            aria-label="Закрыть"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 text-sm bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Тур или ж/д маршрут
            </label>
            <select
              value={targetKey}
              onChange={(e) => setTargetKey(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            >
              {tours.map((t) => (
                <option key={`tour:${t.id}`} value={`tour:${t.id}`}>
                  Тур · {t.title}
                </option>
              ))}
              {trains.map((tr) => (
                <option key={`train:${tr.id}`} value={`train:${tr.id}`}>
                  Поезд · {tr.trainName} ({tr.departureStation} — {tr.arrivalStation})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Оценка
              </label>
              <div className="flex items-center gap-1 py-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1"
                    aria-label={`Оценка ${star}`}
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= rating
                          ? 'fill-amber-500 text-amber-500'
                          : 'text-slate-300 dark:text-slate-700'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Класс поездки
              </label>
              <select
                value={tripClass}
                onChange={(e) => setTripClass(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="economy">Эконом-класс</option>
                <option value="luxury">Люкс-класс</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Заголовок отзыва
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Короткое впечатление о маршруте"
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Подробный комментарий
            </label>
            <textarea
              required
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Расскажите о сервисе, поезде, отеле и работе менеджера..."
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg transition-colors"
            >
              {busy ? 'Публикация...' : 'Опубликовать отзыв'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
