import { DateTime } from 'luxon'
import Movie from '#models/movie'
import tmdb, {
  mapTmdbMovieToAttributes,
  type MovieAttributes,
  type TmdbMovieDetails,
} from '#services/tmdb_service'

export interface ColumnChange {
  column: keyof MovieAttributes
  oldValue: unknown
  newValue: unknown
}

export interface SyncMovieReport {
  movieId: number
  tmdbId: number
  updated: boolean
  changes: ColumnChange[]
}

function normalizeComparableValue(value: unknown): unknown {
  if (value === null || value === undefined || value === '') {
    return null
  }

  if (DateTime.isDateTime(value)) {
    return value.isValid ? value.toISODate() : null
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString()
  }

  return value
}

export function isSameValue(currentValue: unknown, nextValue: unknown): boolean {
  const left = normalizeComparableValue(currentValue)
  const right = normalizeComparableValue(nextValue)

  if (left === right) {
    return true
  }

  if (typeof left === 'number' && typeof right === 'number') {
    if (Number.isNaN(left) && Number.isNaN(right)) return true
    return Math.abs(left - right) < 1e-6
  }

  return false
}

export default class MovieSyncService {
  /**
   * Met à jour un film existant depuis l'endpoint Movie details de TMDB.
   * N'exécute movie.save() que si au moins une colonne a changé.
   */
  async syncMovie(movie: Movie, tmdbDetails?: TmdbMovieDetails): Promise<SyncMovieReport> {
    if (!movie.tmdbId) {
      throw new Error(`Le film #${movie.id} ne possède pas d'identifiant TMDB.`)
    }

    const details = tmdbDetails ?? (await tmdb.details(movie.tmdbId))
    const mappedAttributes = mapTmdbMovieToAttributes(details)

    const changes: ColumnChange[] = []

    for (const column of Object.keys(mappedAttributes) as Array<keyof MovieAttributes>) {
      const oldValue = movie[column]
      const nextValue = mappedAttributes[column]

      if (!isSameValue(oldValue, nextValue)) {
        changes.push({
          column,
          oldValue,
          newValue: nextValue,
        })
        ;(movie as unknown as Record<string, unknown>)[column] = nextValue
      }
    }

    if (changes.length > 0) {
      await movie.save()
    }

    return {
      movieId: movie.id,
      tmdbId: movie.tmdbId,
      updated: changes.length > 0,
      changes,
    }
  }
}