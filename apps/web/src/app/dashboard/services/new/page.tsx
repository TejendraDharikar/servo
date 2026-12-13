"use client";

import { useRouter } from "next/navigation";
import { Panel } from "@/components/dashboard/dashboard-shell";
import { ServiceForm, emptyServiceValues, toServiceRequest } from "@/components/dashboard/service-form";
import { useCreateService } from "@/hooks/use-provider-workspace";

export default function NewServicePage() {
  const router = useRouter();
  const createService = useCreateService();

  return (
    <Panel title="Add a service">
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
    </Panel>
  );
}
