import { Injectable } from '@angular/core';

export type EditorialTable = 'news_articles' | 'reviews';

type ColumnValue = string | number | null;

export interface EditorialChange {
    key: string;
    operationId: string;
    owner: string;
    table: EditorialTable;
    id: string;
    queuedAt: string;
    baseVersion: string | null;
    values: Record<string, ColumnValue>;
    cover: File | null;
    problem?: string;
}

@Injectable({ providedIn: 'root' })
export class EditorStorage {
    private database?: Promise<IDBDatabase>;

    private open(): Promise<IDBDatabase> {
        return this.database ??= new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open('lagun-editor', 1);
            request.onupgradeneeded = () => {
                request.result.createObjectStore('changes', { keyPath: 'key' })
                    .createIndex('owner', 'owner');
                request.result.createObjectStore('snapshots');
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        }).catch((error) => {
            this.database = undefined;
            throw error;
        });
    }

    private async request<T>(
        store: 'changes' | 'snapshots',
        mode: IDBTransactionMode,
        operation: (store: IDBObjectStore) => IDBRequest<T>,
    ): Promise<T> {
        const database = await this.open();
        return new Promise<T>((resolve, reject) => {
            const transaction = database.transaction(store, mode);
            const request = operation(transaction.objectStore(store));
            transaction.oncomplete = () => resolve(request.result);
            transaction.onabort = () => reject(transaction.error ?? request.error);
        });
    }

    add(change: EditorialChange) {
        return this.request('changes', 'readwrite', (store) => store.add(change));
    }

    mark(change: EditorialChange, problem: string) {
        return this.request('changes', 'readwrite', (store) => store.put({ ...change, problem }));
    }

    remove(key: string) {
        return this.request('changes', 'readwrite', (store) => store.delete(key));
    }

    async pending(owner: string): Promise<EditorialChange[]> {
        const changes: EditorialChange[] = await this.request(
            'changes', 'readonly', (store) => store.index('owner').getAll(owner));
        return changes.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
    }

    saveSnapshot(owner: string, table: EditorialTable, records: unknown[]) {
        return this.request('snapshots', 'readwrite', (store) => store.put(records, owner + ':' + table));
    }

    readSnapshot(owner: string, table: EditorialTable): Promise<unknown[] | undefined> {
        return this.request('snapshots', 'readonly', (store) => store.get(owner + ':' + table));
    }
}
