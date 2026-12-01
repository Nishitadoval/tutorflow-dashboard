import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { ServerStatusService } from '../services/server-status.service';
import { withColdStartRetry } from './cold-start';

/**
 * Only GETs are retried. Re-sending a POST/PATCH/DELETE after an ambiguous
 * failure could repeat a write (a duplicated homework item, say), and by the
 * time someone is writing, the page's initial GETs have already woken the
 * server anyway.
 */
export const coldStartInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'GET') return next(req);
  return withColdStartRetry(() => next(req), inject(ServerStatusService));
};
