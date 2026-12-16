import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { ArrowLeft, Clock, Users } from 'lucide-react';
import { db, fetchServerClockMs } from '../firebase';
import { mapMockTestDoc } from '../mockFirebase';
import type { MockTest } from '../types/mock';
import { formatTashkentTime } from '../utils/mockSchedule';

interface MockWaitingRoomProps {
  mock: MockTest;
  candidateName: string;
  onLiveStarted: (updatedMock: MockTest, serverNowMs: number) => void;
  onMockClosed: () => void;
  onLeave: () => void;
}

function formatCountdown(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const MockWaitingRoom: React.FC<MockWaitingRoomProps> = ({
  mock,
  candidateName,
  onLiveStarted,
  onMockClosed,
  onLeave,
}) => {
  const [liveMock, setLiveMock] = useState<MockTest>(mock);
  const [waitingCount, setWaitingCount] = useState<number>(1);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(60);
  const startedFiredRef = useRef(false);
  const waitIdRef = useRef<string>(
    `wait_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  const serverBaseRef = useRef<{ serverMs: number; perfMs: number }>({
    serverMs: Date.now(),
    perfMs: performance.now(),
  });

  // Sync server clock on mount & join mockWaiting
  useEffect(() => {
    let active = true;
    const waitDocRef = doc(db, 'mockWaiting', waitIdRef.current);

    const init = async () => {
      const serverMs = await fetchServerClockMs();
      if (!active) return;
      serverBaseRef.current = { serverMs, perfMs: performance.now() };
      try {
        await setDoc(waitDocRef, {
          mockId: mock.id,
          joinedAt: serverTimestamp(),
        });
      } catch {
        // Ignore transient waiting registration error
      }
    };

    void init();

    return () => {
      active = false;
      void deleteDoc(waitDocRef).catch(() => {});
    };
  }, [mock.id]);

  // Listen to waiting count
  useEffect(() => {
    const q = query(collection(db, 'mockWaiting'), where('mockId', '==', mock.id));
    const unsub = onSnapshot(q, (snap) => {
      setWaitingCount(Math.max(1, snap.size));
    });
    return unsub;
  }, [mock.id]);

  // Listen to live mock state (Admin Start / Stop)
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'mockTests', mock.id), (snap) => {
      if (!snap.exists()) return;
      const updated = mapMockTestDoc(snap.id, snap.data() as Record<string, unknown>);
      setLiveMock(updated);

      if (updated.status === 'closed' && !startedFiredRef.current) {
        startedFiredRef.current = true;
        onMockClosed();
        return;
      }

      if (updated.status === 'live' && !startedFiredRef.current) {
        startedFiredRef.current = true;
        const currentServerNow =
          serverBaseRef.current.serverMs +
          (performance.now() - serverBaseRef.current.perfMs);
        onLiveStarted(updated, currentServerNow);
      }
    });
    return unsub;
  }, [mock.id, onLiveStarted, onMockClosed]);

  // Countdown tick to startsAtMs
  useEffect(() => {
    const tick = () => {
      if (startedFiredRef.current) return;
      const currentServerNow =
        serverBaseRef.current.serverMs +
        (performance.now() - serverBaseRef.current.perfMs);
      const targetMs = liveMock.startsAtMs ?? currentServerNow + 60_000;
      const diffSec = Math.max(0, Math.ceil((targetMs - currentServerNow) / 1000));
      setRemainingSeconds(diffSec);

      if (diffSec <= 0 && liveMock.status !== 'closed') {
        startedFiredRef.current = true;
        onLiveStarted(liveMock, currentServerNow);
      }
    };

    tick();
    const id = window.setInterval(tick, 300);
    return () => window.clearInterval(id);
  }, [liveMock, onLiveStarted]);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-6">
      <div>
        <button
          type="button"
          onClick={onLeave}
          className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Chiqish</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-10 text-center space-y-6">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[#0F5257] dark:text-[#5EC2C7]">
            Jonli mock — Kutish xonasi
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            {liveMock.title}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300">
            Hurmatli <strong>{candidateName}</strong>, mock boshlanishini kuting. Vaqt kelganda
            imtihon avtomatik ochiladi.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-[#EAF3F3] dark:bg-[#0F5257]/30 border border-[#B8D4D6] dark:border-[#0F5257] space-y-2">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F5257] dark:text-[#7CD7DC]">
            <Clock className="w-4 h-4" aria-hidden="true" />
            <span>Boshlanishigacha qolgan vaqt</span>
          </div>
          <p className="text-4xl sm:text-5xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatCountdown(remainingSeconds)}
          </p>
          {liveMock.entryEndsAtMs && liveMock.closesAtMs && (
            <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 pt-1">
              Kirish oynasi (Toshkent): {formatTashkentTime(liveMock.startsAtMs)} –{' '}
              {formatTashkentTime(liveMock.entryEndsAtMs)} · Yopilish:{' '}
              {formatTashkentTime(liveMock.closesAtMs)}
            </p>
          )}
        </div>

        <div className="inline-flex items-center gap-2.5 text-base font-semibold text-slate-700 dark:text-slate-200">
          <Users className="w-5 h-5 text-[#0F5257] dark:text-[#5EC2C7]" aria-hidden="true" />
          <span className="tabular-nums">Hozir {waitingCount} kishi kutmoqda</span>
        </div>
      </div>
    </div>
  );
};
