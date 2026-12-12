/** Error jo HTTP status code ke saath client ko bheja jaata hai. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}