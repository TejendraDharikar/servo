"use client";

import { useRouter } from "next/navigation";
import { PageHeading } from "@/components/dashboard/dashboard-shell";
import { ServiceForm, emptyServiceValues, toServiceRequest } from "@/components/dashboard/service-form";
import { useCreateService } from "@/hooks/use-provider-workspace";

export default function NewServicePage() {
  const router = useRouter();
  const createService = useCreateService();

  return (
    <div>
      <PageHeading title="Add a service" description="Four short steps, and customers can book it." />
      <ServiceForm
        defaultValues={emptyServiceValues}
        submitLabel="Publish service"
        pending={createService.isPending}
        error={createService.error}
        onSubmit={async (values) => {
          await createService.mutateAsync(toServiceRequest(values));
          router.push("/dashboard/services");
        }}
      />
    </div>
  );
}
