import { Router } from 'express';
import { publicStatistics } from '../stats.js';
import { rpc } from '../supabase.js';

export const publicRoutes = Router();

publicRoutes.get('/stats', async (req, res) => res.json(await publicStatistics()));

publicRoutes.get('/complaints', async (req, res) => {
  const rows = await rpc('public_complaints');
  res.json(rows.map((r) => ({
    id: r.id, category: r.category, status: r.status, address: r.address, lat: r.latitude, lng: r.longitude,
    department: r.department ?? 'Not assigned', createdAt: r.created_at, supportCount: r.support_count,
  })));
});
