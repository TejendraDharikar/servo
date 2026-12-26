"use client";

import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeading, Panel, ProfileGate } from "@/components/dashboard/dashboard-shell";
import { ServiceForm, toServiceRequest } from "@/components/dashboard/service-form";
import { useMyProviderProfile, useUpdateService } from "@/hooks/use-provider-workspace";

export default function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const profileQuery = useMyProviderProfile();
  const updateService = useUpdateService();
  const service = profileQuery.data?.services.find((s) => s.id === id);

  return (
    <ProfileGate state={profileQuery}>
      {!service ? (
        <Panel>
          <p className="mb-4 text-sm text-brand-muted">This service doesn&apos;t exist or isn&apos;t yours.</p>
          <Link href="/dashboard/services" className="text-sm font-semibold text-brand-primary hover:underline">
            Back to your services
          </Link>
        </Panel>
      ) : (
        <div>
          <PageHeading
            title={`Edit “${service.name}”`}
            description="Changes show to customers as soon as you save. Bookings already made keep their price."
          />
          <ServiceForm
            currentCategory={service.category}
            defaultValues={{
              categoryId: service.category.id,
              name: service.name,
              description: service.description ?? "",
              price: service.price,
              durationMinutes: service.durationMinutes,
              imageUrl: service.imageUrl ?? "",
              hours: service.hours,
            }}
            submitLabel="Save changes"
            pending={updateService.isPending}
            error={updateService.error}
            onSubmit={async (values) => {
              await updateService.mutateAsync({ id: service.id, ...toServiceRequest(values) });
              router.push("/dashboard/services");
            }}
          />
        </div>
      )}
    </ProfileGate>
  );
}
