import { getCurrentUser } from "@/src/api/server/currentUser";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { Ellipsis, Share, SquareArrowRightExit, User } from "lucide-react";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";
import styles from "./profile.module.css"
import { Button } from "@/src/components/atoms/Button/Button";
import Link from "next/link";
import { Avatar } from "@/src/components/atoms/Avatar/Avatar";
import { redirect } from "next/navigation";


export default async function Profile () {
    const user = await getCurrentUser();
    if (!user) redirect("/signout");

    return (
        <PageTransition>
            <div className={styles.main}>
                <div className={styles.menu} >
                    <IconButton
                        icon={<Ellipsis size={30}/>}
                        label="More options"
                        //popoverTarget=
                    />
                </div>
                <div className={styles.profilePic}>
                    <div className={styles.avatarWrap}>
                        <Avatar src={user.avatarUrl} alt="Profile picture" className={styles.avatar} />
                        {user.avatarUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={user.avatarUrl} alt="" aria-hidden="true" className={styles.avatarGlow} />
                        )}
                    </div>
                </div>
                <div className={styles.nameGroup}>
                    <h1 className={styles.displayName}>{(user?.displayName) ? (user.displayName) : (user?.username)}</h1>
                    <h2 className={styles.username}>{user?.username}</h2>
                </div>
                <div className={styles.profileButtons}>
                    <Button size="md" href="/profile/edit">Edit Profile</Button>
                    <Button size="sm" aria-label="Share profile"><Share/></Button>
                </div>
                <div className={styles.userStats}>
                    <Link href="/profile/pins" className={styles.stat}>
                        <span className={styles.statValue}>{user?.pins}</span>{" "}
                        <span className={styles.statLabel}>pins</span>
                    </Link>
                    <Link href="/profile/followers" className={styles.stat}>
                        <span className={styles.statValue}>{user?.followers}</span>{" "}
                        <span className={styles.statLabel}>followers</span>
                    </Link>
                    <Link href="/profile/following" className={styles.stat}>
                        <span className={styles.statValue}>{user?.following}</span>{" "}
                        <span className={styles.statLabel}>following</span>
                    </Link>
                </div>
            </div>
        </PageTransition>
    );
}