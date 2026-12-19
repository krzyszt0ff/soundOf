import Link from "next/link";

export default function UserNotFound() {
    return (
        <div style={{ padding: "4rem 1rem", textAlign: "center" }}>
            <h1>This user doesn&apos;t exist</h1>
            <p>
                <Link href="/">Back to the map</Link>
            </p>
        </div>
    );
}