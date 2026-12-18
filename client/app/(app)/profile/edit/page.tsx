import { redirect } from "next/navigation";
import { getCurrentUser } from "@/src/api/server/currentUser";
import { EditProfileForm } from "@/src/components/organisms/EditProfileForm/EditProfileForm";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";

export default async function EditProfilePage() {
    const user = await getCurrentUser();
    if (!user) redirect("/signout");

    return (
        <PageTransition>
            <EditProfileForm
                initial={{
                    displayName: user.displayName ?? "",
                    username: user.username,
                    bio: user.bio ?? "",
                    avatarUrl: user.avatarUrl,
                }}
            />
        </PageTransition>
    );
}