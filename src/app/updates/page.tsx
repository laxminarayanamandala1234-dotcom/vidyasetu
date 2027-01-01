import { UpdatesHub } from "@/components/UpdatesHub";
import { getApprovedContentUpdates } from "@/lib/content-updates";
import { getOfficialSocialLinks } from "@/lib/social-config";

export const dynamic = "force-dynamic";

export default async function UpdatesPage() {
  const [updates, socialLinks] = await Promise.all([
    getApprovedContentUpdates(),
    Promise.resolve(getOfficialSocialLinks()),
  ]);
  return (
    <UpdatesHub
      initialUpdates={updates.items}
      updatesConfigured={updates.configured}
      socialLinks={socialLinks}
    />
  );
}
