import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export function normalizeDoc<T>(snap: any): T {
  const data = snap.data() || {};
  const converted: Record<string, any> = { id: snap.id };
  Object.keys(data).forEach((k) => {
    const val = data[k];
    converted[k] = val instanceof Timestamp ? val.toDate().toISOString() : val;
  });
  return converted as T;
}

export function cleanPayload(payload: Record<string, any>): Record<string, any> {
  const clean: Record<string, any> = {};
  Object.entries(payload).forEach(([k, v]) => {
    if (v !== undefined && k !== 'id') {
      clean[k] = v;
    }
  });
  return clean;
}

export async function listCollection<T>(
  colName: string,
  orderField = 'created_at',
  desc = true
): Promise<T[]> {
  try {
    const q = query(collection(db, colName), orderBy(orderField, desc ? 'desc' : 'asc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<T>(d));
  } catch (err) {
    try {
      const snap = await getDocs(collection(db, colName));
      return snap.docs.map((d) => normalizeDoc<T>(d));
    } catch (innerErr) {
      handleFirestoreError(innerErr || err, OperationType.LIST, colName);
    }
  }
}

export async function createDocument(colName: string, payload: Record<string, any>): Promise<string> {
  try {
    const ref = await addDoc(collection(db, colName), {
      ...cleanPayload(payload),
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, colName);
  }
}

export async function setDocument(
  colName: string,
  id: string,
  payload: Record<string, any>
): Promise<void> {
  try {
    await setDoc(
      doc(db, colName, id),
      {
        ...cleanPayload(payload),
        updated_at: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${colName}/${id}`);
  }
}

export async function updateDocument(
  colName: string,
  id: string,
  payload: Record<string, any>
): Promise<void> {
  try {
    await updateDoc(doc(db, colName, id), {
      ...cleanPayload(payload),
      updated_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${colName}/${id}`);
  }
}

export async function deleteDocument(colName: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, colName, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${colName}/${id}`);
  }
}

const OFFICIAL_REGIONS = [
  { code: 'SLO', name: 'Solo' },
  { code: 'SKH', name: 'Sukoharjo' },
  { code: 'KRA', name: 'Karanganyar' },
  { code: 'SRG', name: 'Sragen' },
  { code: 'BYL', name: 'Boyolali' },
  { code: 'KLT', name: 'Klaten' },
  { code: 'JOG', name: 'Jogja' },
];

export async function ensureInitialRegions(): Promise<void> {
  try {
    const snap = await getDocs(collection(db, 'regions'));
    if (!snap.empty) return;
    await Promise.all(
      OFFICIAL_REGIONS.map((r) =>
        setDoc(doc(db, 'regions', `region_${r.code.toLowerCase()}`), {
          code: r.code,
          name: r.name,
          status: 'aktif',
          coordinator_name: '',
          notes: '',
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        })
      )
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'regions');
  }
}
