"use client";

import { createContext, use, useCallback, useMemo, useState, type ReactNode } from "react";
import type { FollowRelation } from "@/src/api/profile";

type FollowRelationsContextValue = {
    relations: Map<string, FollowRelation>;
    setRelation: (profileId: string, relation: FollowRelation) => void;
};

const FollowRelationsContext = createContext<FollowRelationsContextValue | null>(null);

type FollowRelationsProviderProps = {
    initial: Record<string, FollowRelation>;
    children: ReactNode;
};

// one source of truth for follow buttons that show the same person in several places
export function FollowRelationsProvider({ initial, children }: FollowRelationsProviderProps) {
    const [relations, setRelations] = useState(() => new Map(Object.entries(initial)));

    const setRelation = useCallback((profileId: string, relation: FollowRelation) => {
        setRelations((prev) => new Map(prev).set(profileId, relation));
    }, []);

    const value = useMemo(() => ({ relations, setRelation }), [relations, setRelation]);

    return <FollowRelationsContext value={value}>{children}</FollowRelationsContext>;
}

// shared state inside a FollowRelationsProvider, plain local state anywhere else
export function useFollowRelation(profileId: string, initial: FollowRelation) {
    const shared = use(FollowRelationsContext);
    const [local, setLocal] = useState(initial);

    if (!shared) return [local, setLocal] as const;

    const relation = shared.relations.get(profileId) ?? initial;
    const setRelation = (next: FollowRelation) => shared.setRelation(profileId, next);
    return [relation, setRelation] as const;
}