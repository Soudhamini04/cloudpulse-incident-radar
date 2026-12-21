export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid input. Check the submitted fields.' });
  }
  if (error.code === 11000) return res.status(409).json({ error: 'A matching record already exists.' });
  if (error.status === 400 && error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON.' });
  }
  if (error.status === 413) return res.status(413).json({ error: 'Request body is too large.' });
  console.error('Request failed:', error.message);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
}
