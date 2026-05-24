import axios, { type AxiosInstance } from 'axios';

/** JSONPlaceholder is used as a stand-in for the real Meta Ads API. */
const META_API_SIMULATION_URL = 'https://jsonplaceholder.typicode.com/posts/1';
const REQUEST_TIMEOUT_MS = 5_000;

export interface MetaApiResponse {
  statusCode: number;
  success: boolean;
}

/** Contract for the Meta API integration — makes it easy to mock in tests. */
export interface IMetaApiService {
  simulateTakedown(adId: string): Promise<MetaApiResponse>;
}

/**
 * Simulates a takedown request to the Meta Ads API.
 *
 * Error handling:
 *  - Timeout  → throws an Error (triggers BullMQ retry)
 *  - 4xx/5xx  → throws an Error (triggers BullMQ retry)
 *  - Network  → throws an Error (triggers BullMQ retry)
 *  - 2xx      → resolves successfully
 */
export class MetaApiService implements IMetaApiService {
  private readonly httpClient: AxiosInstance;

  constructor() {
    this.httpClient = axios.create({
      timeout: REQUEST_TIMEOUT_MS,
    });
  }

  async simulateTakedown(adId: string): Promise<MetaApiResponse> {
    try {
      const response = await this.httpClient.get<unknown>(META_API_SIMULATION_URL);

      return {
        statusCode: response.status,
        success: true,
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        // Timeout / connection aborted
        if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
          throw new Error(`Meta API timeout for ad "${adId}"`);
        }

        // HTTP 4xx / 5xx
        if (error.response) {
          throw new Error(
            `Meta API returned HTTP ${error.response.status} for ad "${adId}"`
          );
        }

        // Generic network error (DNS failure, ECONNREFUSED, etc.)
        throw new Error(
          `Meta API network error for ad "${adId}": ${error.message}`
        );
      }

      // Re-throw anything that is not an Axios error
      throw error;
    }
  }
}
