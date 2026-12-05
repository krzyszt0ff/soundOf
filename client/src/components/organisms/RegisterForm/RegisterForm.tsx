"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { register, type RegisterFieldErrors } from "@/src/api/auth";
import { uploadAvatar } from "@/src/api/profile";
import { AuthForm } from "@/src/components/organisms/AuthForm/AuthForm";
import { Field } from "@/src/components/molecules/Field/Field";
import { AvatarUpload } from "@/src/components/molecules/AvatarUpload/AvatarUpload";
import { AuthSwitch } from "@/src/components/molecules/AuthSwitch/AuthSwitch";
import { Button } from "@/src/components/atoms/Button/Button";

type FormFieldErrors = RegisterFieldErrors & { repeatPassword?: string };

type RegisterState = {
    error: string | null;
    fieldErrors: FormFieldErrors;
    values: { username: string; email: string };
};

const initialState: RegisterState = {
    error: null,
    fieldErrors: {},
    values: { username: "", email: "" },
};

export function RegisterForm() {
    const router = useRouter();
    const [avatar, setAvatar] = useState<File | null>(null);

    async function registerAction(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
        const username = String(formData.get("username") ?? "").trim();
        const email = String(formData.get("email") ?? "").trim();
        const password = String(formData.get("password") ?? "");
        const repeatPassword = String(formData.get("repeatPassword") ?? "");
        const values = { username, email };

        if (password !== repeatPassword) {
            return { error: null, fieldErrors: { repeatPassword: "Passwords don't match" }, values };
        }

        const result = await register({ username, email, password });
        if (!result.ok) {
            return { error: result.error, fieldErrors: result.fieldErrors, values };
        }

        if (avatar) {
            const upload = await uploadAvatar(avatar);
            if (!upload.ok) console.warn("Avatar upload failed:", upload.error);
        }

        router.push("/");
        router.refresh();
        return { error: null, fieldErrors: {}, values };
    }

    const [state, formAction, isPending] = useActionState(registerAction, initialState);
    const { fieldErrors, values } = state;

    return (
        <AuthForm
            title="Sign up"
            backHref="/auth"
            action={formAction}
            error={state.error}
            submit={
                <Button type="submit" disabled={isPending}>
                    {isPending ? "Creating account..." : "Next"}
                </Button>
            }
            footer={
                <AuthSwitch question="Already a user?" linkLabel="Sign In" href="/auth/login" />
            }
        >
            <Field
                label="Username"
                name="username"
                autoComplete="username"
                required
                minLength={3}
                maxLength={32}
                pattern="[a-zA-Z0-9_]+"
                title="Letters, numbers and underscores only"
                defaultValue={values.username}
                error={fieldErrors.username}
            />
            <Field
                label="E-mail"
                name="email"
                type="email"
                autoComplete="email"
                required
                defaultValue={values.email}
                error={fieldErrors.email}
            />
            <Field
                label="Password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
                error={fieldErrors.password}
            />
            <Field
                label="Repeat password"
                name="repeatPassword"
                type="password"
                autoComplete="new-password"
                required
                error={fieldErrors.repeatPassword}
            />
            <AvatarUpload onFileChange={setAvatar} />
        </AuthForm>
    );
}