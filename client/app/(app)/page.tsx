import { MapLoader } from "@/src/components/organisms/Map/MapLoader";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";
import styles from "./home.module.css";

export default function Home() {
    return (
        <PageTransition>
            <div className={styles.main}>
                <div className={styles.mapPage}>
                    <MapLoader />
                </div>
            </div>
        </PageTransition>
    );
}