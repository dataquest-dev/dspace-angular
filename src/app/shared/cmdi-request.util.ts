import { Request } from 'express';

const CMDI_TYPE = 'application/x-cmdi+xml';

/**
 * Path of a handle, for example /handle/11234/1-1, but not /handle/uuid/<uuid>
 */
export const HANDLE_PATH = /^\/handle\/(?!uuid\/)([^/]+\/.+)$/;

/**
 * Whether the client wants the CMDI record of a handle instead of its page: ?format=cmdi, or CMDI preferred over HTML
 * in the Accept header.
 * @param req request of {@link HANDLE_PATH}
 */
export function isCmdiRequest(req: Request): boolean {
  return req.query.format === 'cmdi' || req.accepts(['html', CMDI_TYPE]) === CMDI_TYPE;
}

/**
 * Path of the CMDI record on the REST server.
 * @param req request of {@link HANDLE_PATH}
 */
export function getCmdiPath(req: Request): string {
  return `/cmdi/oai-metadata?metadataPrefix=cmdi&handle=${encodeURIComponent(req.params[0])}`;
}
