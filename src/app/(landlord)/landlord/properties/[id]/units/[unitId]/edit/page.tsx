import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { UnitForm } from "@/components/forms/UnitForm";
import { ArrowLeft } from "lucide-react";

export default async function EditUnitPage({
  params,
}: {
  params: { id: string; unitId: string };
}) {
  const session = await getServerSession(authOptions);
  const landlordProfile = await db.landlordProfile.findUnique({
    where: { userId: session!.user.id },
  });
  if (!landlordProfile) redirect("/login");

  const unit = await db.unit.findFirst({
    where: {
      id: params.unitId,
      propertyId: params.id,
      property: { landlordId: landlordProfile.id },
    },
  });
  if (!unit) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/landlord/properties/${params.id}/units/${unit.id}`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold">Edit unit</h1>
          <p className="text-muted-foreground text-sm">Unit {unit.unitNumber}</p>
        </div>
      </div>
      <UnitForm
        propertyId={params.id}
        initial={{
          id: unit.id,
          unitNumber: unit.unitNumber,
          bedrooms: unit.bedrooms,
          bathrooms: unit.bathrooms,
          weeklyRent: unit.weeklyRent ? Number(unit.weeklyRent) : null,
        }}
        redirectTo={`/landlord/properties/${params.id}/units/${unit.id}`}
      />
    </div>
  );
}
