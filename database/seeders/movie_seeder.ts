import Movie from '#models/movie'
import tmdb, { mapTmdbMovieToAttributes, type TmdbMovie } from '#services/tmdb_service'
import { BaseSeeder } from '@adonisjs/lucid/seeders'

const PAGES_TO_FETCH = 5

export default class extends BaseSeeder {
  async run() {
    const movies = new Map<number, TmdbMovie>()

    for (let page = 1; page <= PAGES_TO_FETCH; page++) {
      for (const movie of await tmdb.popular(page)) {
        movies.set(movie.id, movie)
      }
    }

    const payload = [...movies.values()].map((movie) => mapTmdbMovieToAttributes(movie))

    await Movie.updateOrCreateMany('tmdbId', payload)
  }
}