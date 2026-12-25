import { searchTracks } from "@/src/api/music";
import { useDebouncedSearch } from "./useDebouncedSearch";

export { MIN_QUERY_LENGTH, type SearchStatus } from "./useDebouncedSearch";

export function useTrackSearch(input: string) {
    const { status, results, searchNow } = useDebouncedSearch(input, searchTracks);
    return { status, tracks: results, searchNow };
}