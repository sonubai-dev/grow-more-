import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireSuperAdmin, setAdminCorsHeaders } from '../lib/server/adminAuth.js';
import { handleAdminOverview } from '../lib/server/adminHandlers/overviewHandler.js';
import { handleAdminShops } from '../lib/server/adminHandlers/shopsHandler.js';
import { handleAdminPartners } from '../lib/server/adminHandlers/partnersHandler.js';
import { handleAdminPayouts } from '../lib/server/adminHandlers/payoutsHandler.js';
import { handleAdminLogs } from '../lib/server/adminHandlers/logsHandler.js';
import { handleAdminBlogs } from '../lib/server/adminHandlers/blogsHandler.js';

export function resolveAdminRouteSegments(req: VercelRequest): string[] {
  const rawQueryRoute = req.query?.route;
  let routePath = Array.isArray(rawQueryRoute) ? rawQueryRoute.join('/') : String(rawQueryRoute || '');

  if (!routePath && req.url) {
    const cleanPath = req.url.split('?')[0] || '';
    routePath = cleanPath.replace(/^\/api\/admin\/?/i, '');
  }

  return routePath
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!setAdminCorsHeaders(res, 'GET,POST,PUT,PATCH,DELETE,OPTIONS', req)) return;
  if (req.method === 'OPTIONS') return res.status(200).end();

  const admin = await requireSuperAdmin(req, res);
  if (!admin) return;

  const [resource, subId] = resolveAdminRouteSegments(req);

  switch (resource) {
    case 'overview':
    case undefined:
      return handleAdminOverview(req, res, admin);
    case 'shops':
      return handleAdminShops(req, res, admin);
    case 'partners':
      return handleAdminPartners(req, res, admin);
    case 'payouts':
      return handleAdminPayouts(req, res, admin);
    case 'logs':
      return handleAdminLogs(req, res, admin);
    case 'blogs':
      return handleAdminBlogs(req, res, admin, subId);
    default:
      return res.status(404).json({ error: `Unknown admin endpoint: /api/admin/${resource}` });
  }
}
