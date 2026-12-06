import { getCurrentUser } from "@/src/api/server/currentUser";

export default async function Profile () {
    const user = await getCurrentUser();
    return (
        <div>
            Hejka, to profil
        </div>
    );
}