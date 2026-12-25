"use client";

import { useRef, useState } from "react";
import { searchProfiles } from "@/src/api/profile";
import { Input } from "@/src/components/atoms/Input/Input";
import { FollowList } from "@/src/components/organisms/FollowList/FollowList";
import { FollowRelationsProvider } from "@/src/components/providers/FollowRelationsProvider";
import { useDebouncedSearch, type SearchStatus } from "@/src/hooks/useDebouncedSearch";
import styles from "./userSearch.module.css";

let rememberedInput = "";

function statusText(status: SearchStatus, count: number): string {
    switch (status) {
        case "idle":    return "Find people by their username or name.";
        case "loading": return count === 0 ? "Searching…" : "";
        case "error":   return "Couldn't search right now. Try again.";
        case "done":    return count === 0 ? "Nobody found." : "";
    }
}

export function UserSearch() {
    const [input, setInput] = useState(() => rememberedInput);
    const inputRef = useRef<HTMLInputElement>(null);
    const { status, results, searchNow } = useDebouncedSearch(input, searchProfiles);
    const message = statusText(status, results.length);

    function handleChange(value: string) {
        setInput(value);
        rememberedInput = value;
    }

    return (
        <FollowRelationsProvider initial={{}}>
            <div className={styles.root}>
                <form
                    role="search"
                    className={styles.form}
                    onSubmit={(e) => {
                        e.preventDefault();
                        searchNow();
                        inputRef.current?.blur();
                    }}
                >
                    <Input
                        ref={inputRef}
                        type="search"
                        value={input}
                        onChange={(e) => handleChange(e.target.value)}
                        placeholder="username or name"
                        aria-label="Search people"
                        enterKeyHint="search"
                        autoComplete="off"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        autoFocus
                        className={styles.input}
                    />
                </form>

                <div className={styles.scroller}>
                    <p role="status" className={styles.message}>{message}</p>
                    {results.length > 0 && <FollowList users={results} emptyText="Nobody found." />}
                </div>
            </div>
        </FollowRelationsProvider>
    );
}