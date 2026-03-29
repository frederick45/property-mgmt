import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { PropertyForm } from "@/components/forms/PropertyForm";
import { ArrowLeft } from "lucide-react";

export default async function EditPropertyPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  const landlordProfile = await db.landlordProfile.findUnique({
    where: { userId: session!.user.id },
  });
  if (!landlordProfile) redirect("/login");

  const property = await db.property.findFirst({
    where: { id: params.id, landlordId: landlordProfile.id },
  });
  if (!property) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/landlord/properties/${property.id}`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold">Edit property</h1>
          <p className="text-muted-foreground text-sm">{property.name}</p>
        </div>
      </div>
      <PropertyForm
        initial={{
          id: property.id,
          name: property.name,
          address: property.address,
          city: property.city,
          state: property.state,
          postcode: property.postcode,
          country: property.country,
        }}
        redirectTo={`/landlord/properties/${property.id}`}
      />
    </div>
  );
}
