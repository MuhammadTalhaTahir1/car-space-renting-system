import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';

import { getSessionFromRequest } from '@/lib/auth/session';
import {
  createSpace,
  ensureSpaceIndexes,
  listSpacesByProvider,
  Space,
} from '@/lib/repositories/spaces';
import { sanitizeCustomAvailability, validateCustomAvailability } from '@/lib/validation/customAvailability';

type SessionPayload = {
  user?: {
    id?: string;
    role?: string;
  };
};

type CreateSpaceBody = Partial<{
  title: string;
  description: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  latitude: number;
  longitude: number;
  hourlyRate: number;
  dailyRate: number;
  currency: string;
  capacity: number;
  amenities: string[];
  availabilityType: Space['availabilityType'];
  customAvailability: Space['customAvailability'];
  images: string[];
  isActive: boolean;
}>;

type ApiResponse<T> = NextResponse<{ data?: T; error?: string }>;

type SpaceSummary = {
  id: string;
  title: string;
  city?: string;
  state?: string;
  hourlyRate: number;
  dailyRate?: number;
  currency: string;
  status: Space['status'];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  images: string[];
};

const VALID_AVAILABILITY_TYPES: Space['availabilityType'][] = ['24_7', 'business_hours', 'custom'];
const MIN_IMAGES = 2;

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

function sanitizeStringArray(values?: string[]): string[] {
  if (!Array.isArray(values)) {
    return [];
  }

  return values
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter((value) => value.length > 0);
}

function sanitizeImages(values?: string[]): string[] {
  return sanitizeStringArray(values);
}

type SessionResolver = (request: Request) => SessionPayload | null | undefined;

function requireProviderSession(
  request: Request,
  resolveSession: SessionResolver = getSessionFromRequest,
): { providerId: ObjectId } | ApiResponse<never> {
  const session = resolveSession(request);

  if (!session?.user?.id || session.user.role !== 'provider') {
    return NextResponse.json({ error: 'Not authorized' }, { status: 401 });
  }

  try {
    return { providerId: new ObjectId(session.user.id) };
  } catch {
    return NextResponse.json({ error: 'Invalid provider id' }, { status: 400 });
  }
}

function serializeSpace(space: Space): SpaceSummary {
  return {
    id: space._id?.toString() ?? '',
    title: space.title,
    city: space.city,
    state: space.state,
    hourlyRate: space.hourlyRate,
    dailyRate: space.dailyRate,
    currency: space.currency,
    status: space.status,
    isActive: space.isActive,
    createdAt: space.createdAt.toISOString(),
    updatedAt: space.updatedAt.toISOString(),
    images: space.images ?? [],
  };
}

export async function GET(request: Request): Promise<ApiResponse<SpaceSummary[]>> {
  const sessionResult = requireProviderSession(request);
  if (sessionResult instanceof NextResponse) {
    return sessionResult;
  }

  try {
    await ensureSpaceIndexes();
    const spaces = await listSpacesByProvider(sessionResult.providerId);
    const visibleSpaces = spaces.filter((space) => space.status !== 'archived');
    return NextResponse.json({ data: visibleSpaces.map(serializeSpace) });
  } catch (error) {
    console.error('Failed to list provider spaces', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

type CreateSpaceDependencies = {
  getSessionFromRequest: SessionResolver;
  ensureSpaceIndexes: typeof ensureSpaceIndexes;
  createSpace: typeof createSpace;
};

export function createProviderSpacesPostHandler({
  getSessionFromRequest: sessionResolver,
  ensureSpaceIndexes: ensureIndexes,
  createSpace: createSpaceFn,
}: CreateSpaceDependencies) {
  return async function POST(request: Request): Promise<ApiResponse<SpaceSummary>> {
    const sessionResult = requireProviderSession(request, sessionResolver);
    if (sessionResult instanceof NextResponse) {
      return sessionResult;
    }

    let payload: CreateSpaceBody;
    try {
      payload = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const title = payload.title?.trim();
    if (!title) {
      return badRequest('Title is required');
    }
    if (typeof payload.hourlyRate !== 'number' || payload.hourlyRate <= 0) {
      return badRequest('Hourly rate must be greater than zero');
    }

    const address = payload.address?.trim();
    if (!address) {
      return badRequest('Street address is required');
    }

    const city = payload.city?.trim();
    if (!city) {
      return badRequest('City is required');
    }

    if (payload.capacity !== undefined && payload.capacity !== null && payload.capacity <= 0) {
      return badRequest('Capacity must be at least 1 vehicle');
    }

    if (payload.dailyRate !== undefined && payload.dailyRate !== null) {
      if (typeof payload.dailyRate !== 'number' || payload.dailyRate <= 0) {
        return badRequest('Daily rate must be greater than zero');
      }
    }

    const images = sanitizeImages(payload.images);
    if (images.length < MIN_IMAGES) {
      return badRequest('Please upload at least two images of the space.');
    }

    const amenities = sanitizeStringArray(payload.amenities);

    const availabilityType = VALID_AVAILABILITY_TYPES.includes(payload.availabilityType ?? '24_7')
      ? (payload.availabilityType as Space['availabilityType'])
      : '24_7';

    let customAvailability: Space['customAvailability'] = [];
    if (availabilityType === 'custom') {
      const sanitizedCustom = sanitizeCustomAvailability(payload.customAvailability ?? []);
      const customError = validateCustomAvailability(sanitizedCustom);
      if (customError) {
        return badRequest(customError);
      }
      customAvailability = sanitizedCustom;
    }

    const coordinates =
      payload.latitude !== undefined && payload.longitude !== undefined
        ? {
            type: 'Point' as const,
            coordinates: [payload.longitude, payload.latitude] as [number, number],
          }
        : undefined;

    try {
      await ensureIndexes();
      const created = await createSpaceFn({
        providerId: sessionResult.providerId,
        title,
        description: payload.description?.trim(),
        address,
        city,
        state: payload.state?.trim(),
        zipCode: payload.zipCode?.trim(),
        coordinates,
        hourlyRate: payload.hourlyRate,
        dailyRate: payload.dailyRate,
        currency: (payload.currency ?? 'AUD').toUpperCase(),
        capacity: payload.capacity,
        amenities,
        images,
        availabilityType,
        customAvailability,
        isActive: payload.isActive ?? false,
        status: 'pending',
        verificationNotes: null,
        ratingAverage: 0,
        ratingCount: 0,
      });

      return NextResponse.json({ data: serializeSpace(created) }, { status: 201 });
    } catch (error) {
      console.error('Failed to create provider space', error);
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
  };
}

export const POST = createProviderSpacesPostHandler({
  getSessionFromRequest,
  ensureSpaceIndexes,
  createSpace,
});
