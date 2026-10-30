/**
 * 本地模型持久化存储工具（基于浏览器原生 IndexedDB）
 * 解决“每个用户模型位置不同，选择后需要永久记住，每次更新自动覆盖”的问题。
 */

const DB_NAME = 'gemma_model_storage';
const STORE_NAME = 'model_files';
const KEY = 'last_user_model_file';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('当前浏览器不支持 IndexedDB'));
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('打开模型数据库失败'));
  });
}

/**
 * 保存用户选择的模型文件（自动覆盖上一次的记录）
 */
export async function saveLastSelectedModel(file: File): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(file, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('[ModelStorage] 保存模型文件到 IndexedDB 失败:', err);
  }
}

/**
 * 读取用户上一次保存的模型文件
 */
export async function loadLastSelectedModel(): Promise<File | null> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(KEY);
      req.onsuccess = () => {
        const result = req.result;
        if (result instanceof File) {
          resolve(result);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch (err) {
    console.warn('[ModelStorage] 从 IndexedDB 读取模型失败:', err);
    return null;
  }
}

/**
 * 清除已记住的模型文件
 */
export async function clearLastSelectedModel(): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('[ModelStorage] 清除模型文件失败:', err);
  }
}
