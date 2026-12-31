export const movieGenres = [
  "All",
  "Action",
  "Adventure",
  "Animation",
  "Comedy",
  "Crime",
  "Documentary",
  "Drama",
  "Fantasy",
  "Horror",
  "Sci-Fi",
  "Biography",
  "Mystery",
  "Western",
] as const;

export type Genre = (typeof movieGenres)[number];

/** Spanish label for each filter value. The value stays in English for the API. */
export const genreLabels: Record<Genre, string> = {
  All: "Todos",
  Action: "Acción",
  Adventure: "Aventura",
  Animation: "Animación",
  Comedy: "Comedia",
  Crime: "Crimen",
  Documentary: "Documental",
  Drama: "Drama",
  Fantasy: "Fantasía",
  Horror: "Terror",
  "Sci-Fi": "Ciencia ficción",
  Biography: "Biografía",
  Mystery: "Misterio",
  Western: "Western",
};

/** Genres the API returns that are not filter values. */
const otherGenreLabels: Record<string, string> = {
  Family: "Familia",
  History: "Historia",
  Music: "Música",
  Musical: "Musical",
  Romance: "Romance",
  "Science Fiction": "Ciencia ficción",
  Sport: "Deporte",
  Thriller: "Suspenso",
  War: "Bélica",
  Short: "Corto",
  News: "Noticias",
  "TV Movie": "Película de TV",
  "Reality-TV": "Reality",
  "Talk-Show": "Entrevistas",
  "Game-Show": "Concurso",
  "Film-Noir": "Cine negro",
};

/** Spanish label for any API genre. Unknown genres stay as they are. */
export const genreLabel = (genre: string): string =>
  (genreLabels as Record<string, string>)[genre] ?? otherGenreLabels[genre] ?? genre;
