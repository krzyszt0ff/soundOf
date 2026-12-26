"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Button } from "../../atoms/Button/Button";
import { Upload, User } from "lucide-react";
import styles from "./avatarUpload.module.css";
import { ACCEPTED_IMAGE_TYPES, validateImage } from "@/src/utils/imageFile";

type AvatarUploadProps = {
    label?: string;
    onFileChange: (file: File | null) => void;
};

export function AvatarUpload({ label = "Profile picture", onFileChange }: AvatarUploadProps) {
    const id = useId();
    const labelId = `${id}-label`;
    const errorId = `${id}-error`;

    const inputRef = useRef<HTMLInputElement>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!previewUrl) return;
        return () => URL.revokeObjectURL(previewUrl);
    }, [previewUrl]);

    function handleChange(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;

        const problem = validateImage(file);
        if (problem) {
            setError(problem);
            return;
        }

        setError(null);
        setPreviewUrl(URL.createObjectURL(file));
        onFileChange(file);
    }

    return (
          <div className={styles.field} role="group" aria-labelledby={labelId}>
      <span id={labelId} className={styles.label}>{label}</span>

      <div className={styles.row}>
        <div className={styles.preview}>
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="Preview of selected profile picture" className={styles.image} />
          ) : (
            <User size={40} />
          )}
        </div>

        <Button
          size="sm"
          className={styles.upload}
          onClick={() => inputRef.current?.click()}
          aria-describedby={error ? errorId : undefined}
        >
          <Upload size={16} />
          {previewUrl ? "Change" : "Upload"}
        </Button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        onChange={handleChange}
        hidden
      />

      {error && <p id={errorId} role="alert" className={styles.error}>{error}</p>}
    </div>
    );
}