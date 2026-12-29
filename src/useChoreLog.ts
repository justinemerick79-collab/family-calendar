import { useEffect, useState } from 'react';
import type { Backend } from './backend';
import { choreWeek, type ChoreRecord } from './chores';
import { addDays, type Day } from './dates';

/** This week and the last one, because a chore from then can still be overdue. */
export function useChoreLog(backend: Backend, today: Day) {
  const [records, setRecords] = useState<ChoreRecord[]>();
  const [logError, setLogError] = useState('');
  const since = addDays(choreWeek(today), -7);
  useEffect(() => backend.watchChoreLog(since, setRecords, setLogError), [backend, since]);
  return { records, logError };
}
