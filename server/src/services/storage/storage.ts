export interface StorageService {
    save(key: string, data: Buffer, contentType: string): Promise<string>;
    remove(key: string): Promise<void>;
}