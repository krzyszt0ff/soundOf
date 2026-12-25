export type StreamingLink = { label: string; href: string };

type TrackLike = { title: string; artists: string[]; deezerId: number | null };

export function streamingLinks(track: TrackLike): StreamingLink[] {
    const query = encodeURIComponent(`${track.artists.join(" ")} ${track.title}`);
    return [
        ...(track.deezerId !== null
            ? [{ label: "Deezer", href: `https://www.deezer.com/track/${track.deezerId}` }]
            : []),
        { label: "Spotify", href: `https://open.spotify.com/search/${query}` },
        { label: "YouTube Music", href: `https://music.youtube.com/search?q=${query}` },
    ];
}