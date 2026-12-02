import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export async function logActivity(params: {
  userId?: string;
  userName: string;
  action: string;
  module: string;
  entityId?: string;
  details?: string;
}) {
  try {
    await addDoc(collection(db, 'activity_logs'), {
      user_id: params.userId || '',
      user_name: params.userName.slice(0, 120),
      action: params.action.slice(0, 300),
      module: params.module.slice(0, 80),
      entity_id: params.entityId || '',
      details: (params.details || '').slice(0, 1000),
      created_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'activity_logs');
  }
}

export async function createNotification(params: {
  title: string;
  message: string;
  type: 'booking' | 'jadwal' | 'keuangan' | 'tugas' | 'sistem';
  relatedEntity?: string;
  relatedId?: string;
}) {
  try {
    await addDoc(collection(db, 'notifications'), {
      title: params.title.slice(0, 160),
      message: params.message.slice(0, 1000),
      type: params.type,
      related_entity: params.relatedEntity || '',
      related_id: params.relatedId || '',
      is_read: false,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'notifications');
  }
}
