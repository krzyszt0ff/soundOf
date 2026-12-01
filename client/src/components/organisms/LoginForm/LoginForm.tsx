"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { login } from "@/src/api/auth";
import { Field } from "../../molecules/Field/Field";
import { Button } from "../../atoms/Button/Button";
import { TextLink } from "../../atoms/TextLink/TextLink";
import { AuthForm } from "../AuthForm/AuthForm";
import { AuthSwitch } from "../../molecules/AuthSwitch/AuthSwitch";

type LoginState = {
    error: string | null;
    identifier: string;
};

const initialState: LoginState = { error: null, identifier: "" };

export function LoginForm() {
    const router = useRouter();

    async function loginAction(__prev: LoginState, formData: FormData): Promise<LoginState> {
        const identifier = String(formData.get("identifier") ?? "");
        const password = String(formData.get("password") ?? "");

        const result = await login({ identifier, password });

        if (!result.ok) {
            return { error: result.error, identifier };
        }

        router.push("/");
        router.refresh();
        return { error: null, identifier };
    }

    const [state, formAction, isPending] = useActionState(loginAction, initialState);

    return (
        <AuthForm
            title="Sign in"
            backHref="/auth"
            action={formAction}
            error={state.error}
            submit={
            <Button type="submit" disabled={isPending}>
                {isPending ? "Signing in..." : "Sign in"}
            </Button>
            }
            footer={
            <AuthSwitch question="Don't have an account?" linkLabel="Sign Up" href="/auth/register" />
            }
        >
            <Field
            label="Username or E-mail"
            name="identifier"
            autoComplete="username"
            defaultValue={state.identifier}
            required
            />
            <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            />
            <TextLink href="/auth/forgot-password">Forgot your password?</TextLink>
        </AuthForm>
    );
}