'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  fetchProviderProfile,
  updateProviderProfile,
  fetchProviderSpace,
  fetchProviderSpaces,
  createProviderSpace,
  updateProviderSpace,
  toggleProviderSpaceActivation,
  deleteProviderSpace,
  ProviderProfile,
  ProviderSpace,
  ProviderSpaceSummary,
  ToggleSpaceActivationPayload,
  UpdateProviderProfilePayload,
} from './api';

const PROVIDER_PROFILE_QUERY_KEY = ['provider-profile'];
const PROVIDER_SPACES_QUERY_KEY = ['provider-spaces'];
const providerSpaceKey = (spaceId: string) => ['provider-space', spaceId];

export function useProviderProfile() {
  return useQuery<{ profile: ProviderProfile }, Error>({
    queryKey: PROVIDER_PROFILE_QUERY_KEY,
    queryFn: fetchProviderProfile,
    retry: false,
  });
}

export function useUpdateProviderProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateProviderProfilePayload) => updateProviderProfile(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROVIDER_PROFILE_QUERY_KEY });
    },
  });
}

export function useProviderSpaces() {
  return useQuery<ProviderSpaceSummary[], Error>({
    queryKey: PROVIDER_SPACES_QUERY_KEY,
    queryFn: async () => {
      const response = await fetchProviderSpaces();
      return response.data;
    },
  });
}

export function useProviderSpace(spaceId?: string) {
  return useQuery<ProviderSpace, Error>({
    queryKey: providerSpaceKey(spaceId ?? 'new'),
    queryFn: async () => {
      const response = await fetchProviderSpace(spaceId as string);
      return response.data;
    },
    enabled: Boolean(spaceId),
    retry: false,
  });
}

export function useCreateProviderSpace() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createProviderSpace,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: PROVIDER_SPACES_QUERY_KEY });
      if (data?.data?.id) {
        queryClient.invalidateQueries({ queryKey: providerSpaceKey(data.data.id) });
      }
    },
  });
}

export function useUpdateProviderSpace() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateProviderSpace,
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: PROVIDER_SPACES_QUERY_KEY });
      const spaceId = data?.data?.id ?? variables.id;
      if (spaceId) {
        queryClient.invalidateQueries({ queryKey: providerSpaceKey(spaceId) });
      }
    },
  });
}

export function useToggleProviderSpaceActivation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ToggleSpaceActivationPayload) => toggleProviderSpaceActivation(payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: PROVIDER_SPACES_QUERY_KEY });
      if (variables.spaceId) {
        queryClient.invalidateQueries({ queryKey: providerSpaceKey(variables.spaceId) });
      }
    },
  });
}

export function useDeleteProviderSpace() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (spaceId: string) => deleteProviderSpace(spaceId),
    onSuccess: (_, spaceId) => {
      queryClient.invalidateQueries({ queryKey: PROVIDER_SPACES_QUERY_KEY });
      if (spaceId) {
        queryClient.removeQueries({ queryKey: providerSpaceKey(spaceId) });
      }
    },
  });
}

