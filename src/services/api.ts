import { GenerateRequestBody, GenerateResponseBody, ApiErrorResponse } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8787/api/generate';

export class ApiError extends Error {
  constructor(message: string, public details?: unknown) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function generateResponse(payload: GenerateRequestBody): Promise<GenerateResponseBody> {
  // Client-side validation: must have text or imageBase64
  if (!payload.text?.trim() && !payload.imageBase64) {
    throw new ApiError('Please paste your message thread or upload a screenshot.');
  }

  try {
    const response = await fetch(API_BASE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let errorText = 'Failed to generate negotiation strategy.';
      try {
        const errorData = (await response.json()) as ApiErrorResponse;
        if (errorData?.error) {
          errorText = errorData.error;
        }
      } catch {
        // Fallback to HTTP status text if JSON parsing fails
        errorText = `Server error (${response.status} ${response.statusText})`;
      }
      throw new ApiError(errorText);
    }

    const data = (await response.json()) as GenerateResponseBody;
    
    // Validate response shape
    if (!data.summary || !Array.isArray(data.options) || data.options.length !== 3) {
      throw new ApiError('Received invalid strategy data format from server.');
    }

    return data;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof TypeError && err.message.includes('fetch')) {
      throw new ApiError('Unable to connect to service. Please check your network connection.');
    }
    throw new ApiError((err as Error).message || 'An unexpected error occurred. Please try again.');
  }
}
