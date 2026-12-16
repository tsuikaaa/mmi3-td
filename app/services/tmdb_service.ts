import env from '#start/env'
import ky, { type KyInstance } from 'ky'
import { DateTime } from 'luxon'

/**
 * https://developer.themoviedb.org/reference/movie-popular-list
 */
export interface TmdbMovie {
  id: number
  title: string
  original_title: string
  overview: string
  poster_path: string | null
  backdrop_path: string | null
  release_date: string
  vote_average: number
  vote_count: number
  popularity: number
  original_language: string
}

/**
 * https://developer.themoviedb.org/reference/movie-details
 */
export interface TmdbMovieDetails extends TmdbMovie {
  tagline?: string | null
  runtime?: number | null
  status?: string
}

export interface MovieAttributes {
  tmdbId: number
  title: string
  originalTitle: string
  overview: string | null
  posterPath: string | null
  backdropPath: string | null
  releaseDate: DateTime | null
  voteAverage: number
  voteCount: number
  popularity: number
  originalLanguage: string
}

export function mapTmdbMovieToAttributes(movie: TmdbMovie): MovieAttributes {
  return {
    tmdbId: movie.id,
    title: movie.title,
    originalTitle: movie.original_title,
    overview: movie.overview || null,
    posterPath: movie.poster_path,
    backdropPath: movie.backdrop_path,
    releaseDate: movie.release_date ? DateTime.fromISO(movie.release_date) : null,
    voteAverage: movie.vote_average,
    voteCount: movie.vote_count,
    popularity: movie.popularity,
    originalLanguage: movie.original_language,
  }
}

export class TmdbService {
  #client: KyInstance

  constructor() {
    this.#client = ky.create({
      prefix: env.get('TMDB_BASE_URL'),
      headers: {
        Authorization: `Bearer ${env.get('TMDB_READ_ACCESS_TOKEN').release()}`,
        Accept: 'application/json',
      },
    })
  }

  /**
   * Récupère une page de films populaires (20 films par page).
   */
  async popular(page: number = 1): Promise<TmdbMovie[]> {
    const response = await this.#client
      .get('movie/popular', { searchParams: { page, language: 'fr-FR' } })
      .json<{ results: TmdbMovie[] }>()

    return response.results
  }

  /**
   * Récupère les détails d'un film sur TMDB.
   */
  async details(tmdbId: number): Promise<TmdbMovieDetails> {
    return this.#client
      .get(`movie/${tmdbId}`, { searchParams: { language: 'fr-FR' } })
      .json<TmdbMovieDetails>()
  }
}

export default new TmdbService()