"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { deleteAccount } from "@/src/api/auth";
import { removeAvatar, updateProfile, uploadAvatar, type ProfileFieldErrors } from "@/src/api/profile";
import { BackLink } from "@/src/components/atoms/BackLink/BackLink";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { Save } from "@/src/components/atoms/Icon/icons";
import { TextArea } from "@/src/components/atoms/TextArea/TextArea";
import { AvatarEditor, type AvatarChange } from "@/src/components/molecules/AvatarEditor/AvatarEditor";
import { ConfirmDialog } from "@/src/components/molecules/ConfirmDialog/ConfirmDialog";
import { Field } from "@/src/components/molecules/Field/Field";
import { Button } from "../../atoms/Button/Button";
import styles from "./editProfileForm.module.css";

const BIO_MAX = 200;

type EditProfileFormProps = {
    initial: {
        displayName: string;
        username: string;
        bio: string;
        avatarUrl: string | null;
    };
};

export function EditProfileForm({ initial }: EditProfileFormProps) {
    const router = useRouter();

    const [displayName, setDisplayName] = useState(initial.displayName);
    const [username, setUsername] = useState(initial.username);
    const [bio, setBio] = useState(initial.bio);
    const [avatar, setAvatar] = useState<AvatarChange>({ kind: "keep" });

    const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [isSaving, startSaving] = useTransition();

    const [confirmOpen, setConfirmOpen] = useState(false);
    const [password, setPassword] = useState("");
    const [passwordError, setPasswordError] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [isDeleting, startDeleting] = useTransition();
    const passwordRef = useRef<HTMLInputElement>(null);

    const bioId = useId();
    const bioCounterId = useId();

    const isDirty =
        displayName !== initial.displayName ||
        username !== initial.username ||
        bio !== initial.bio ||
        avatar.kind !== "keep";

    // the dialog opens in its own (child) effect, which runs before this one, so the field is ready to focus
    useEffect(() => {
        if (confirmOpen) passwordRef.current?.focus();
    }, [confirmOpen]);

    function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!isDirty || isSaving) return;

        setFieldErrors({});
        setFormError(null);

        startSaving(async () => {
            const result = await updateProfile({ displayName, username, bio });
            if (!result.ok) {
                setFieldErrors(result.fieldErrors);
                setFormError(result.error);
                return;
            }

            if (avatar.kind === "replace") {
                const upload = await uploadAvatar(avatar.file);
                if (!upload.ok) {
                    setFormError(upload.error);
                    return;
                }
            } else if (avatar.kind === "remove") {
                if (!(await removeAvatar())) {
                    setFormError("Couldn't remove your photo. Try again.");
                    return;
                }
            }

            startSaving(() => {
                router.push("/profile");
                router.refresh();
            });
        });
    }

    function handleDelete() {
        if (!password || isDeleting) return;
        setDeleteError(null);
        setPasswordError(null);

        startDeleting(async () => {
            const result = await deleteAccount(password);
            if (!result.ok) {
                setDeleteError(result.error);
                setPasswordError(result.passwordError ?? null);
                return;
            }

            startDeleting(() => {
                router.replace("/auth");
                router.refresh();
            });
        });
    }

    function closeConfirm() {
        setConfirmOpen(false);
        setPassword("");
        setPasswordError(null);
        setDeleteError(null);
    }

    return (
        <>
            <form className={styles.form} onSubmit={handleSubmit}>
                <header className={styles.header}>
                    <BackLink href="/profile" label="Back to profile" />
                    <h1 className={styles.title}>edit profile</h1>
                    <IconButton
                        type="submit"
                        label={isSaving ? "Saving…" : "Save changes"}
                        icon={<Save size={22} />}
                        disabled={!isDirty || isSaving}
                        className={styles.save}
                    />
                </header>

                <AvatarEditor currentUrl={initial.avatarUrl} change={avatar} onChange={setAvatar} />

                <Field
                    label="Display name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={username}
                    maxLength={32}
                    autoComplete="nickname"
                    error={fieldErrors.display_name}
                />

                <Field
                    label="Username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    minLength={3}
                    maxLength={32}
                    pattern="[a-zA-Z0-9_]+"
                    title="Letters, numbers and underscores only"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="username"
                    error={fieldErrors.username}
                />

                <div className={styles.field}>
                    <div className={styles.labelRow}>
                        <label htmlFor={bioId} className={styles.label}>Bio</label>
                        <span id={bioCounterId} className={styles.counter}>{bio.length}/{BIO_MAX}</span>
                    </div>
                    <TextArea
                        id={bioId}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        maxLength={BIO_MAX}
                        aria-describedby={bioCounterId}
                        aria-invalid={fieldErrors.bio ? true : undefined}
                    />
                    {fieldErrors.bio && <p className={styles.error}>{fieldErrors.bio}</p>}
                </div>

                {formError && <p role="alert" className={styles.error}>{formError}</p>}

                <Button type="submit" size="lg" disabled={!isDirty || isSaving} className={styles.submit}>
                    {isSaving ? "saving…" : "save changes"}
                </Button>

                <div className={styles.dangerZone}>
                    <button type="button" className={styles.danger} onClick={() => setConfirmOpen(true)}>
                        Delete account
                    </button>
                </div>
            </form>

            <ConfirmDialog
                open={confirmOpen}
                title="Are you sure you want to delete your account?"
                description="You cannot undo this action. Enter your password to confirm."
                confirmLabel={isDeleting ? "Deleting…" : "Delete my account"}
                confirmDisabled={!password}
                pending={isDeleting}
                error={deleteError}
                onConfirm={handleDelete}
                onCancel={closeConfirm}
            >
                <Field
                    ref={passwordRef}
                    label="Password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    error={passwordError ?? undefined}
                    disabled={isDeleting}
                />
            </ConfirmDialog>
        </>
    );
}