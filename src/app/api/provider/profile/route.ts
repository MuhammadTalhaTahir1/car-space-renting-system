import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

import { getSessionFromRequest } from "@/lib/auth/session";
import { findProviderProfileByUserId, updateProviderProfile } from "@/lib/repositories/providerProfiles";

type SessionPayload = {
  user?: {
    id?: string;
    role?: string;
  };
};

export async function GET(request: Request) {
  const session = getSessionFromRequest<SessionPayload>(request);
  const userId = session?.user?.id;
  const role = session?.user?.role;

  if (!userId || role !== "provider") {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    const profile = await findProviderProfileByUserId(new ObjectId(userId));

    if (!profile) {
      return NextResponse.json(
        { error: "Provider profile not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        profile: {
          id: profile._id?.toString() || null,
          userId: profile.userId.toString(),
          businessName: profile.businessName,
          contactName: profile.contactName,
          phone: profile.phone,
          address: profile.address,
          city: profile.city,
          state: profile.state,
          zipCode: profile.zipCode,
          taxId: profile.taxId,
          bankAccountLast4: profile.bankAccountLast4,
          status: profile.status,
          businessType: profile.businessType,
          createdAt: profile.createdAt.toISOString(),
          updatedAt: profile.updatedAt.toISOString(),
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Failed to load provider profile", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

type UpdateProfileBody = {
  businessName?: string;
  contactName?: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  taxId?: string;
  businessType?: 'individual' | 'company';
};

export async function PATCH(request: Request) {
  const session = getSessionFromRequest<SessionPayload>(request);
  const userId = session?.user?.id;
  const role = session?.user?.role;

  if (!userId || role !== "provider") {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let payload: UpdateProfileBody;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const profile = await findProviderProfileByUserId(new ObjectId(userId));

    if (!profile) {
      return NextResponse.json(
        { error: "Provider profile not found" },
        { status: 404 },
      );
    }

    // Prepare update object with only provided fields
    const updates: UpdateProfileBody = {};
    if (payload.businessName !== undefined) updates.businessName = payload.businessName.trim() || undefined;
    if (payload.contactName !== undefined) updates.contactName = payload.contactName.trim() || undefined;
    if (payload.phone !== undefined) updates.phone = payload.phone.trim() || undefined;
    if (payload.address !== undefined) updates.address = payload.address.trim() || undefined;
    if (payload.city !== undefined) updates.city = payload.city.trim() || undefined;
    if (payload.state !== undefined) updates.state = payload.state.trim() || undefined;
    if (payload.zipCode !== undefined) updates.zipCode = payload.zipCode.trim() || undefined;
    if (payload.taxId !== undefined) updates.taxId = payload.taxId.trim() || undefined;
    if (payload.businessType !== undefined) updates.businessType = payload.businessType;

    await updateProviderProfile(new ObjectId(userId), updates);

    // Fetch updated profile
    const updatedProfile = await findProviderProfileByUserId(new ObjectId(userId));

    if (!updatedProfile) {
      return NextResponse.json(
        { error: "Failed to retrieve updated profile" },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        profile: {
          id: updatedProfile._id?.toString() || null,
          userId: updatedProfile.userId.toString(),
          businessName: updatedProfile.businessName,
          contactName: updatedProfile.contactName,
          phone: updatedProfile.phone,
          address: updatedProfile.address,
          city: updatedProfile.city,
          state: updatedProfile.state,
          zipCode: updatedProfile.zipCode,
          taxId: updatedProfile.taxId,
          bankAccountLast4: updatedProfile.bankAccountLast4,
          status: updatedProfile.status,
          businessType: updatedProfile.businessType,
          createdAt: updatedProfile.createdAt.toISOString(),
          updatedAt: updatedProfile.updatedAt.toISOString(),
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Failed to update provider profile", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

