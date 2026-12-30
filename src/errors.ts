/** A mistake in the host's own code or catalog. Never caused by a proposed layout or a figure. */
export class SetupError extends Error {
  override name = 'SetupError';
}
