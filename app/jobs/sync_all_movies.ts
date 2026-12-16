import { Job } from '@adonisjs/queue'
import type { JobOptions } from '@adonisjs/queue/types'
import Movie from '#models/movie'
import SyncMovie from '#jobs/sync_movie'

interface SyncAllMoviesPayload {}

export default class SyncAllMovies extends Job<SyncAllMoviesPayload> {
  static options: JobOptions = {
    queue: 'default',
    maxRetries: 3,
  }

  async execute() {
    const perPage = 50
    let page = 1
    let totalDispatched = 0

    while (true) {
      const paginator = await Movie.query()
        .select('id', 'tmdbId')
        .orderBy('id', 'asc')
        .paginate(page, perPage)

      const movies = paginator.all()
      if (movies.length === 0) {
        break
      }

      for (const movie of movies) {
        await SyncMovie.dispatch({
          movieId: movie.id,
          tmdbId: movie.tmdbId,
        })
        totalDispatched++
      }

      if (page >= paginator.lastPage) {
        break
      }

      page++
    }

    console.log(`[SyncAllMovies] Dispatched ${totalDispatched} SyncMovie jobs`)
  }

  async failed(error: Error) {
    console.error('[SyncAllMovies] Failed:', error.message)
  }
}