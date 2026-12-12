import dynamic from "next/dynamic";
import styles from "./map.module.css";

export const LocationPickerLoader = dynamic(() => import("./LocationPicker"), {
    ssr: false,
    loading: () => <div className={styles.picker} />,
});