import { Job } from '@adonisjs/queue'
import logger from '@adonisjs/core/services/logger'
import Movie from '#models/movie'
import SyncMovie from './sync_movie.js'

export default class SyncAllMovies extends Job {
  static options = {
    queue: 'tmdb',
  }

  async execute(): Promise<void> {
    let dispatchedCount = 0

    // Parcourt par paquets de 100 films pour garder une empreinte mémoire faible
    const batchSize = 100
    let page = 1

    while (true) {
      const movies = await Movie.query().select('id').orderBy('id', 'asc').paginate(page, batchSize)
      const rows = movies.all()

      if (rows.length === 0) {
        break
      }

      for (const movie of rows) {
        await SyncMovie.dispatch({ movieId: movie.id, by: 'id' })
        dispatchedCount++
      }

      if (page >= movies.lastPage) {
        break
      }

      page++
    }

    logger.info({ dispatchedCount }, 'Mise en file de la synchronisation complète terminée')
  }

  async failed(error: unknown): Promise<void> {
    logger.error({ err: error }, 'Échec définitif du job de mise à jour complète des films')
  }
}