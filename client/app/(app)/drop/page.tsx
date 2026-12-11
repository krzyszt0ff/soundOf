import Link from "next/link";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";

export default async function DropPinPage({ searchParams }: PageProps<"/drop">) {
    const { lat, lng } = await searchParams;

    return (
        <PageTransition>
            <div>
                <Link href="/">×</Link>
                <h1>drop a pin</h1>
                <p>Start: {lat ?? "?"}, {lng ?? "?"}</p>
            </div>
        </PageTransition>
    );
}