'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import SpaceCard from '@/components/ui/SpaceCard';
import { usePublicSpaces } from '@/features/spaces/hooks';
import { useCurrentUser } from '@/features/auth/hooks';
import { useAuthStore } from '@/stores/authStore';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

type ActiveFilters = {
  city?: string;
  state?: string;
  minPrice?: number;
  maxPrice?: number;
  availabilityType?: '24_7' | 'business_hours' | 'custom';
  day?: string;
  startTime?: string;
  endTime?: string;
};

type FilterFormState = {
  city: string;
  state: string;
  minPrice: string;
  maxPrice: string;
  availabilityType: '' | '24_7' | 'business_hours' | 'custom';
  day: string;
  startTime: string;
  endTime: string;
};

function filtersToFormState(filters: ActiveFilters): FilterFormState {
  return {
    city: filters.city ?? '',
    state: filters.state ?? '',
    minPrice: filters.minPrice?.toString() ?? '',
    maxPrice: filters.maxPrice?.toString() ?? '',
    availabilityType: filters.availabilityType ?? '',
    day: filters.day ?? '',
    startTime: filters.startTime ?? '',
    endTime: filters.endTime ?? '',
  };
}

function parseSearchParams(params: URLSearchParams): ActiveFilters {
  const city = params.get('city')?.trim() || undefined;
  const state = params.get('state')?.trim() || undefined;
  const availabilityTypeParam = params.get('availabilityType');
  const availabilityType =
    availabilityTypeParam === '24_7' || availabilityTypeParam === 'business_hours' || availabilityTypeParam === 'custom'
      ? availabilityTypeParam
      : undefined;

  const parseNumber = (value: string | null) => {
    if (!value) return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  };

  const minPrice = parseNumber(params.get('minPrice'));
  const maxPrice = parseNumber(params.get('maxPrice'));

  const day = params.get('day')?.trim() || undefined;
  const startTime = params.get('startTime') || undefined;
  const endTime = params.get('endTime') || undefined;

  return {
    city,
    state,
    minPrice,
    maxPrice,
    availabilityType,
    day,
    startTime,
    endTime,
  };
}

export default function PublicSpacesPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const activeFilters = useMemo(() => parseSearchParams(searchParams), [searchParams]);
  const { data, isLoading, isError } = usePublicSpaces({
    city: activeFilters.city,
    state: activeFilters.state,
    minPrice: activeFilters.minPrice,
    maxPrice: activeFilters.maxPrice,
    availabilityType: activeFilters.availabilityType,
    day: activeFilters.day,
    startTime: activeFilters.startTime,
    endTime: activeFilters.endTime,
  });
  const spaces = data ?? [];
  useCurrentUser();
  const { isAuthenticated } = useAuthStore();

  const [formState, setFormState] = useState<FilterFormState>(() => filtersToFormState(activeFilters));

  const handleFilterSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();

    if (formState.city.trim()) params.set('city', formState.city.trim());
    if (formState.state.trim()) params.set('state', formState.state.trim());
    if (formState.minPrice.trim()) params.set('minPrice', formState.minPrice.trim());
    if (formState.maxPrice.trim()) params.set('maxPrice', formState.maxPrice.trim());
    if (formState.availabilityType) params.set('availabilityType', formState.availabilityType);

    if (formState.availabilityType === 'custom' && formState.day && formState.startTime && formState.endTime) {
      params.set('day', formState.day);
      params.set('startTime', formState.startTime);
      params.set('endTime', formState.endTime);
    }

    const query = params.toString();
    router.push(`/spaces${query ? `?${query}` : ''}`);
  };

  const handleClearFilters = () => {
    setFormState(filtersToFormState({}));
    router.push('/spaces');
    setShowAdvancedFilters(false);
  };

  const hasActiveFilters = Object.values(activeFilters).some((value) => value !== undefined && value !== '');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(hasActiveFilters);

  return (
    <div className="min-h-screen py-12 lg:py-16 px-6 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 w-full">
      <header className="mb-10 sm:mb-14">
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-3">Browse Parking Spaces</h1>
        <p className="text-white/70 text-base sm:text-lg max-w-3xl">
          Discover verified spaces available for instant booking. Every listing is approved by our admin team and actively managed by providers.
        </p>
      </header>

      <section className="mb-10">
        <Card className="p-6 bg-white/5 border border-white/10">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-4">
            <form onSubmit={handleFilterSubmit} className="flex flex-col sm:flex-row gap-3 flex-1">
              <input
                type="text"
                value={formState.city}
                onChange={(e) => setFormState((prev) => ({ ...prev, city: e.target.value }))}
                className="flex-1 px-4 py-2 rounded-lg bg-white/10 border border-white/20 text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
                placeholder="Search by city..."
              />
              <Button type="submit">Search</Button>
              <Button type="button" variant="outline" onClick={() => setShowAdvancedFilters((prev) => !prev)}>
                {showAdvancedFilters ? 'Hide Filters' : 'Filters'}
              </Button>
              {hasActiveFilters && (
                <Button type="button" variant="outline" onClick={handleClearFilters}>
                  Clear
                </Button>
              )}
            </form>
            {hasActiveFilters && (
              <p className="text-xs text-white/60">
                Showing filtered results{spaces.length > 0 ? ` (${spaces.length})` : ''}
              </p>
            )}
          </div>

          {showAdvancedFilters && (
            <form onSubmit={handleFilterSubmit} className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm text-white/70 mb-1">Min hourly price</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.minPrice}
                    onChange={(e) => setFormState((prev) => ({ ...prev, minPrice: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm text-white/70 mb-1">Max hourly price</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.maxPrice}
                    onChange={(e) => setFormState((prev) => ({ ...prev, maxPrice: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
                    placeholder="50"
                  />
                </div>
                <div>
                  <label className="block text-sm text-white/70 mb-1">State</label>
                  <input
                    type="text"
                    value={formState.state}
                    onChange={(e) => setFormState((prev) => ({ ...prev, state: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
                    placeholder="e.g., NSW"
                  />
                </div>
                <div>
                  <label className="block text-sm text-white/70 mb-1">Availability type</label>
                  <select
                    value={formState.availabilityType}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, availabilityType: e.target.value as FilterFormState['availabilityType'] }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
                  >
                    <option value="" className="bg-slate-900">
                      Any
                    </option>
                    <option value="24_7" className="bg-slate-900">
                      24 / 7 Access
                    </option>
                    <option value="business_hours" className="bg-slate-900">
                      Business Hours
                    </option>
                    <option value="custom" className="bg-slate-900">
                      Custom Schedule
                    </option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm text-white/70 mb-1">Day</label>
                  <select
                    value={formState.day}
                    onChange={(e) => setFormState((prev) => ({ ...prev, day: e.target.value }))}
                    disabled={formState.availabilityType !== 'custom'}
                    className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 disabled:opacity-40"
                  >
                    <option value="" className="bg-slate-900">
                      Any
                    </option>
                    {DAYS.map((day) => (
                      <option key={day} value={day} className="bg-slate-900">
                        {day}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-white/70 mb-1">From</label>
                  <input
                    type="time"
                    value={formState.startTime}
                    onChange={(e) => setFormState((prev) => ({ ...prev, startTime: e.target.value }))}
                    disabled={formState.availabilityType !== 'custom'}
                    className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 disabled:opacity-40"
                  />
                </div>
                <div>
                  <label className="block text-sm text-white/70 mb-1">To</label>
                  <input
                    type="time"
                    value={formState.endTime}
                    onChange={(e) => setFormState((prev) => ({ ...prev, endTime: e.target.value }))}
                    disabled={formState.availabilityType !== 'custom'}
                    className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 disabled:opacity-40"
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <Button type="submit" variant="secondary">
                  Apply filters
                </Button>
                {hasActiveFilters && (
                  <Button type="button" variant="outline" onClick={handleClearFilters}>
                    Reset
                  </Button>
                )}
              </div>
            </form>
          )}
        </Card>
      </section>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index} className="p-6 border-white/10 bg-white/5 h-72">
              <div className="w-full h-full animate-pulse bg-white/10 rounded-lg" />
            </Card>
          ))}
        </div>
      ) : isError ? (
        <Card className="p-8 text-center text-red-200 border-red-500/40 bg-red-500/10">
          Unable to load spaces right now. Please try again later.
        </Card>
      ) : spaces.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {spaces.map((space) => (
            <SpaceCard
              key={space.id}
              id={space.id}
              title={space.title}
              hourlyRate={space.hourlyRate}
              currency={space.currency}
              description={space.description}
              address={space.address}
              city={space.city}
              state={space.state}
              amenities={space.amenities}
              image={space.images?.[0]}
              providerBadge={space.providerBadge}
              ratingAverage={space.ratingAverage}
              ratingCount={space.ratingCount}
              isActive
              href={`/spaces/${space.id}`}
            />
          ))}
        </div>
      ) : (
        <Card className="p-12 text-center">
          <div className="text-5xl mb-4">🚗</div>
          <h2 className="text-2xl font-bold text-white mb-2">No spaces match those filters</h2>
          <p className="text-white/70 mb-6">
            Try adjusting your search criteria to discover more available parking spaces.
            {!isAuthenticated && ' Create an account to get notified when new listings appear.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button variant="outline" onClick={handleClearFilters}>
              Clear filters
            </Button>
          {!isAuthenticated && (
            <Link href="/register">
              <Button variant="secondary">Create a free account</Button>
            </Link>
          )}
          </div>
        </Card>
      )}
    </div>
  );
}


