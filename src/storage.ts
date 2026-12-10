import { type Budget, parseBudget } from './budget';
let database: Promise<IDBDatabase> | undefined;
function open() {
  return database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('folio-budget', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('budget');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other Folio tabs and try again.'));
  });
}
export async function readBudget(): Promise<Budget | null> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = db.transaction('budget').objectStore('budget').get('current');
    request.onsuccess = () => { try { resolve(request.result ? parseBudget(request.result) : null); } catch (e) { reject(e); } };
    request.onerror = () => reject(request.error);
  });
}
export async function saveBudget(budget: Budget) {
  const db = await open();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('budget', 'readwrite');
    tx.objectStore('budget').put(budget, 'current');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
