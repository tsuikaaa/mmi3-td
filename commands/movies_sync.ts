import { BaseCommand, args, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { DateTime } from 'luxon'
import Movie from '#models/movie'
import MovieSyncService from '#services/movie_sync_service'
import SyncMovie from '#jobs/sync_movie'
import SyncAllMovies from '#jobs/sync_all_movies'

export default class MoviesSync extends BaseCommand {
  static commandName = 'movies:sync'
  static description = 'Synchronize a movie or all movies with TMDB'

  static options: CommandOptions = {
    startApp: true,
  }

  @args.string({
    description: 'Movie ID to synchronize',
    required: false,
  })
  declare movieId?: string

  @flags.boolean({
    description: 'Dispatch the job to the queue instead of running immediately',
  })
  declare queue: boolean

  @flags.boolean({
    description: 'Synchronize all movies now',
  })
  declare all: boolean

  private formatCell(value: unknown, maxLength = 65): string {
    if (value === null || value === undefined || value === '') {
      return '—'
    }

    let formatted: string
    if (DateTime.isDateTime(value)) {
      formatted = value.isValid ? (value.toISODate() ?? value.toISO() ?? '') : 'Invalid Date'
    } else if (value instanceof Date) {
      formatted = Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString()
    } else if (typeof value === 'object') {
      formatted = JSON.stringify(value)
    } else {
      formatted = String(value)
    }

    const singleLine = formatted.replace(/\s+/g, ' ').trim()
    if (singleLine.length <= maxLength) {
      return singleLine
    }

    return `${singleLine.slice(0, maxLength - 1)}…`
  }

  private async runAllImmediate(): Promise<void> {
    const syncService = await this.app.container.make(MovieSyncService)
    const batchSize = 100
    let page = 1
    let totalMovies = 0
    let updatedMovies = 0
    let failedMovies = 0

    while (true) {
      const paginator = await Movie.query()
        .orderBy('id', 'asc')
        .paginate(page, batchSize)

      const movies = paginator.all()
      if (movies.length === 0) {
        break
      }

      for (const movie of movies) {
        totalMovies++
        try {
          const report = await syncService.syncMovie(movie)
          if (report.updated) {
            updatedMovies++
          }
        } catch (error) {
          failedMovies++
          const message = error instanceof Error ? error.message : String(error)
          this.logger.warning(`Film #${movie.id} ignoré/en erreur : ${message}`)
        }
      }

      if (page >= paginator.lastPage) {
        break
      }

      page++
    }

    if (failedMovies > 0 && updatedMovies === 0) {
      this.logger.error(
        `Synchronisation terminée avec des erreurs (${failedMovies}/${totalMovies} échec(s)).`
      )
      this.exitCode = 1
      return
    }

    this.logger.success(
      `Synchronisation complète terminée : ${updatedMovies} mis à jour sur ${totalMovies} film(s) (${failedMovies} erreur(s)).`
    )
  }

  async run() {
    if (this.all) {
      await this.runAllImmediate()
      return
    }

    if (!this.movieId) {
      this.logger.error('Veuillez indiquer un identifiant de film ou passer l’option --all.')
      this.exitCode = 1
      return
    }

    const id = Number(this.movieId)
    if (!Number.isInteger(id) || id <= 0) {
      this.logger.error(`Identifiant de film invalide : "${this.movieId}".`)
      this.exitCode = 1
      return
    }

    const movie = await Movie.find(id)
    if (!movie) {
      this.logger.error(`Aucun film trouvé en base avec l’identifiant #${id}.`)
      this.exitCode = 1
      return
    }

    if (this.queue) {
      await SyncMovie.dispatch({ movieId: movie.id, by: 'id' })
      this.logger.info(`Job SyncMovie mis en file pour le film #${movie.id}.`)
      return
    }

    try {
      const syncService = await this.app.container.make(MovieSyncService)
      const report = await syncService.syncMovie(movie)

      if (!report.updated || report.changes.length === 0) {
        this.logger.info(`Le film #${movie.id} ("${movie.title}") est déjà à jour.`)
        return
      }

      const table = this.ui.table()
      table.head(['Champ', 'Avant', 'Après'])

      for (const change of report.changes) {
        table.row([
          String(change.column),
          this.formatCell(change.oldValue, 65),
          this.formatCell(change.newValue, 65),
        ])
      }

      table.render()
      this.logger.success(
        `Film #${movie.id} mis à jour (${report.changes.length} champ(s) modifié(s)).`
      )
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.logger.error(`Échec de la synchronisation du film #${movie.id} : ${message}`)
      this.exitCode = 1
    }
  }
}