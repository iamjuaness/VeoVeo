import { describe, it, expect, vi } from 'vitest';
import { tiffaraGet } from '../../core/http/tiffara.js';
import { getAllEpisodesInternal } from './imdb-series.controller.js';

vi.mock('../../core/http/tiffara.js', () => ({ tiffaraGet: vi.fn(), TTL: {} }));
vi.mock('../movies/imdb.controller.js', () => ({ fetchMoviesBatchRaw: vi.fn() }));

describe('getAllEpisodesInternal', () => {
  it('throws instead of returning a partial list', async () => {
    vi.mocked(tiffaraGet)
      .mockResolvedValueOnce({ episodes: [{ id: 'e1' }], nextPageToken: 'p2' })
      .mockResolvedValueOnce(null);
    await expect(getAllEpisodesInternal('tt1')).rejects.toThrow();
  });
});
