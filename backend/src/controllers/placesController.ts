import { Request, Response } from 'express';
import { fetchNearbySafePlaces } from '../services/placesService';
import { IncidentReport } from '../models/IncidentReport';
import { haversineDistanceKm } from '../utils/geo';
import { AppError, asyncHandler } from '../utils/errors';

export const getNearbyPlaces = asyncHandler(async (req: Request, res: Response) => {
  const lat = parseFloat(String(req.query.lat));
  const lng = parseFloat(String(req.query.lng));
  const radius = parseInt(String(req.query.radius || '3000'), 10);
  const category = req.query.category ? String(req.query.category) : undefined;

  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new AppError('Valid lat and lng query parameters are required.', 400);
  }

  const osmResult = await fetchNearbySafePlaces({
    latitude: lat,
    longitude: lng,
    radiusMeters: radius,
    category,
  });

  // Also return nearby verified community safety reports clearly marked as community reports
  const verifiedReports = await IncidentReport.find({ status: 'verified' })
    .select('title description category severity location createdAt')
    .limit(50);

  const nearbyReports = verifiedReports
    .map((r) => ({
      id: r._id,
      title: r.title,
      category: r.category,
      severity: r.severity,
      latitude: r.location.latitude,
      longitude: r.location.longitude,
      areaLabel: r.location.areaLabel,
      distanceKm: haversineDistanceKm(lat, lng, r.location.latitude, r.location.longitude),
      source: 'community-report' as const,
      verified: false, // Distinguishes community reports from official emergency facilities
      createdAt: r.createdAt,
    }))
    .filter((r) => r.distanceKm <= radius / 1000)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  res.json({
    success: true,
    places: osmResult.places,
    communityReports: nearbyReports,
    liveFetchSucceeded: osmResult.liveFetchSucceeded,
    sourceNote: osmResult.sourceNote,
  });
});
