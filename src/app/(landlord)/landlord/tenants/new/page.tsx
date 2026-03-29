import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TenantForm } from "@/components/forms/TenantForm";
import { ArrowLeft } from "lucide-react";

export default function NewTenantPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/landlord/tenants">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold">Add tenant</h1>
          <p className="text-muted-foreground text-sm">
            Create a login account for a tenant.
          </p>
        </div>
      </div>
      <TenantForm />
    </div>
  );
}
