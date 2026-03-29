import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PropertyForm } from "@/components/forms/PropertyForm";
import { ArrowLeft } from "lucide-react";

export default function NewPropertyPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/landlord/properties">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold">Add property</h1>
          <p className="text-muted-foreground text-sm">
            Create a new property in your portfolio.
          </p>
        </div>
      </div>
      <PropertyForm />
    </div>
  );
}
