import type { Meal } from '../lib/model'
import { mealIllustration } from '../lib/culinary-art'
import { StoredPhoto } from './photo'

/** Prefer an uploaded meal photograph; otherwise render a stable decorative illustration without changing records. */
export function MealPicture({
  meal,
  className = '',
  decorative = false,
}: {
  meal: Meal
  className?: string
  decorative?: boolean
}) {
  return meal.photoId ? (
    <StoredPhoto
      id={meal.photoId}
      alt={decorative ? '' : `อาหาร ${meal.title}`}
      className={className}
      decorative={decorative}
    />
  ) : (
    <img
      className={`${className} culinary-illustration`}
      src={mealIllustration(meal)}
      alt=""
      aria-hidden="true"
      data-meal-illustration="true"
      loading="lazy"
      decoding="async"
    />
  )
}
