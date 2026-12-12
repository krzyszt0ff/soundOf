"use client";

import { useId, useState, useTransition } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { LatLngTuple } from "leaflet";
import { createPin, type PinVisibility } from "@/src/api/pins";
import type { TrackResult } from "@/src/api/music";
import { BackLink } from "@/src/components/atoms/BackLink/BackLink";
import { Button } from "@/src/components/atoms/Button/Button";
import { HueSlider } from "@/src/components/atoms/HueSlider/HueSlider";
import { Globe, Lock, Users, X } from "@/src/components/atoms/Icon/icons";
import { TextArea } from "@/src/components/atoms/TextArea/TextArea";
import { SegmentedControl, type SegmentOption } from "@/src/components/molecules/SegmentedControl/SegmentedControl";
import { TrackRow } from "@/src/components/molecules/TrackRow/TrackRow";
import { LocationPickerLoader } from "@/src/components/organisms/Map/LocationPickerLoader";
import { TrackSearch } from "@/src/components/organisms/TrackSearch/TrackSearch";
import { DEFAULT_PIN_HUE } from "@/src/config/map";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import clsx from "clsx";
import styles from "./dropPinForm.module.css";

const DESCRIPTION_MAX = 500;

const VISIBILITY_OPTIONS: SegmentOption<PinVisibility>[] = [
    { value: "public", label: "public", icon: <Globe size={16} /> },
    { value: "friends", label: "friends", icon: <Users size={16} /> },
    { value: "private", label: "private", icon: <Lock size={16} /> },
];

const VISIBILITY_HINTS: Record<PinVisibility, string> = {
    public: "Everyone can see this pin",
    friends: "Only people you follow who also follow you back",
    private: "Only you can see this pin",
};

type DropPinFormProps = {
    initialCenter: LatLngTuple;
};

export function DropPinForm({ initialCenter }: DropPinFormProps) {
    const router = useRouter();

    const [position, setPosition] = useState<LatLngTuple>(initialCenter);
    const [track, setTrack] = useState<TrackResult | null>(null);
    const [description, setDescription] = useState("");
    const [visibility, setVisibility] = useState<PinVisibility>("public");
    const [hue, setHue] = useState(DEFAULT_PIN_HUE);

    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const descriptionId = useId();
    const counterId = useId();
    const hueId = useId();

    function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!track || isPending) return;

        const [lat, lon] = position;
        setError(null);

        startTransition(async () => {
            const result = await createPin({
                deezerTrackId: track.deezerId,
                lat,
                lon,
                description,
                visibility,
                hue,
            });

            if (!result.ok) {
                setError(result.error);
                return;
            }

            const params = new URLSearchParams({
                pin: result.pinId,
                lat: lat.toFixed(5),
                lng: lon.toFixed(5),
            });
            startTransition(() => router.push(`/?${params}`));
        });
    }

    return (
        <div className={styles.container}>
            <form className={styles.form} onSubmit={handleSubmit}>
                <header className={styles.header}>
                    <BackLink href="/" label="Close" icon={<X size={24} />} />
                    <h1 className={styles.title}>drop a pin</h1>
                </header>

                <section className={clsx(styles.section, styles.location)}>
                    <LocationPickerLoader
                        initialCenter={initialCenter}
                        hue={hue}
                        onCenterChange={setPosition}
                    />
                    <p className={styles.hint}>
                        Drag the map to adjust location · {position[0].toFixed(5)}, {position[1].toFixed(5)}
                    </p>
                </section>

                <div className={styles.fields}>
                    <section className={styles.section}>
                    {track ? (
                        <div className={styles.selectedField}>
                            <p className={styles.label}>song</p>
                            <div className={styles.selectedTrack}>
                                <TrackRow track={track} />
                                <IconButton label="Change song" icon={<X size={20} />} onClick={() => setTrack(null)} />
                            </div>
                        </div>
                    ) : (
                        <TrackSearch onSelect={setTrack} />
                    )}
                    </section>

                    <div className={styles.section}>
                        <div className={styles.labelRow}>
                            <label htmlFor={descriptionId} className={styles.label}>description (optional)</label>
                            <span id={counterId} className={styles.counter}>
                                {description.length}/{DESCRIPTION_MAX}
                            </span>
                        </div>
                        <TextArea
                            id={descriptionId}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            maxLength={DESCRIPTION_MAX}
                            placeholder="What does this place sound like?"
                            aria-describedby={counterId}
                        />
                    </div>

                    <div className={styles.section}>
                        <SegmentedControl
                            legend="visibility"
                            options={VISIBILITY_OPTIONS}
                            value={visibility}
                            onChange={setVisibility}
                        />
                        <p className={styles.helper}>{VISIBILITY_HINTS[visibility]}</p>
                    </div>

                    <div className={styles.section}>
                        <label htmlFor={hueId} className={styles.label}>pin color</label>
                        <HueSlider id={hueId} value={hue} onChange={setHue} />
                    </div>

                    {error && <p role="alert" className={styles.error}>{error}</p>}

                    <div className={styles.section}>
                        <Button type="submit" size="lg" disabled={!track || isPending}>
                            {isPending ? "dropping…" : "drop"}
                        </Button>
                        {!track && <p className={styles.helper}>Pick a song to drop your pin</p>}
                    </div>
                </div>
            </form>
        </div>
    );
}