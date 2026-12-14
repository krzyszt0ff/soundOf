import { MapLoader } from "@/src/components/organisms/Map/MapLoader";
import styles from "./hub.module.css";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";

export default function Hub() {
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