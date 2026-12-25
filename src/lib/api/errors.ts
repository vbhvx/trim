/** An error whose message is safe to show the user. `handleApiError` turns it into a JSON response. */
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
    public details?: unknown
  ) {
    super(message);
  }
}
