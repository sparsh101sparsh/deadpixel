let connection;

function openHistory() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open("deadpixel", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("comparisons", { keyPath: "id", autoIncrement: true });
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          connection = null;
        };
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    }).catch(error => {
      connection = null;
      throw error;
    });
  }
  return connection;
}

async function operation(mode, action) {
  const database = await openHistory();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("comparisons", mode);
    const request = action(transaction.objectStore("comparisons"));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

export const addSession = record => operation("readwrite", store => store.add(record));
export const readSession = id => operation("readonly", store => store.get(id));
export const deleteSession = id => operation("readwrite", store => store.delete(id));
export const clearSessions = () => operation("readwrite", store => store.clear());
export const listSessions = () => operation("readonly", store => store.getAll());
