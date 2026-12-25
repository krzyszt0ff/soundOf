import type { Level } from "@/src/types/user";
import styles from "./levelBar.module.css";

type LevelBarProps = {
    level: Level;
};

export function LevelBar({ level }: LevelBarProps) {
    const span = level.nextLevelAt - level.levelStart;
    const progress = level.xp - level.levelStart;
    const percent = Math.round((progress / span) * 100);
    const toGo = level.nextLevelAt - level.xp;

    return (
        <div className={styles.root}>
            <div className={styles.labels}>
                <span className={styles.level}>level {level.level}</span>
                <span className={styles.next}>{toGo} XP to level {level.level + 1}</span>
            </div>
            <div className={styles.track} aria-hidden="true">
                <div className={styles.fill} style={{ inlineSize: `${percent}%` }} />
            </div>
        </div>
    );
}