part(() => {
    // 사진 기록은 IndexedDB에 보관 (사진 원본 + 5V/GND·직접 연결 선택). 사용할 수 없으면 기록만 건너뜁니다.
    let dbPromise = null;
    const getDb = () => dbPromise || (dbPromise = new Promise((res, rej) => {
      try {
        const r = indexedDB.open('ohmic', 1);
        r.onupgradeneeded = () => { r.result.createObjectStore('photos', { keyPath: 'id' }).createIndex('projectId', 'projectId'); };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    }));
    const dbDo = (mode, fn) => getDb().then(db => new Promise((res, rej) => {
      const t = db.transaction('photos', mode); let req;
      try { req = fn(t.objectStore('photos')); } catch (e) { rej(e); return; }
      t.oncomplete = () => res(req ? req.result : undefined);
      t.onerror = t.onabort = () => rej(t.error);
    }));
    const photosOf = pid => dbDo('readonly', st => st.index('projectId').getAll(pid));
    const deleteProjectPhotos = pid => dbDo('readwrite', st => {
      const req = st.index('projectId').openKeyCursor(IDBKeyRange.only(pid));
      req.onsuccess = () => { const c = req.result; if (c) { st.delete(c.primaryKey); c.continue(); } };
      return req;
    });

});
