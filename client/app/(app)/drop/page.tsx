import Link from "next/link";
export default async function DropPinPage({ searchParams }: PageProps<"/drop">) {
    const { lat, lng } = await searchParams;

    return (
        <div>
            <Link href="/">×</Link>
            <h1>drop a pin</h1>
            <p>Start: {lat ?? "?"}, {lng ?? "?"}</p>
        </div>
    );
}